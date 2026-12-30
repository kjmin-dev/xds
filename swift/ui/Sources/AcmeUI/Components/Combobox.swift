import SwiftUI

/// Searchable option picker supporting single or multiple selection (with removable tags).
/// On touch clients, opens a bottom sheet with a search field at top over full list rows.
///
/// An app that searches by itself, such as on a server, turns `filter` off: the list then shows
/// `options` as they are given, whatever is typed, and `onQueryChange` tells what is typed.
///
/// With `onCreate`, a row after the matches offers to create an option named as what is typed, while
/// no option has that name. Choosing it calls `onCreate` with the name: the app adds the option and
/// chooses it.
public struct AcmeCombobox<Value: Hashable & Sendable>: View {
    private let label: String?
    private let options: [SelectOption<Value>]
    private let multiple: Bool
    private let singleValue: Binding<Value?>?
    private let multipleValues: Binding<[Value]>?
    private let placeholder: String?
    private let description: String?
    private let error: String?
    private let emptyLabel: String?
    private let disabled: Bool
    private let clearable: Bool
    private let filter: Bool
    private let loading: Bool
    private let onClear: (() -> Void)?
    private let onQueryChange: ((String) -> Void)?
    private let onCreate: ((String) -> Void)?

    @State private var isOpen = false
    @State private var query = ""
    /// The chosen options as they were last listed, for an app that lists only what a search finds.
    @State private var known: [Value: SelectOption<Value>] = [:]
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.isEnabled) private var isEnabled

    public init(
        label: String? = nil,
        options: [SelectOption<Value>],
        value: Binding<Value?>,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        emptyLabel: String? = nil,
        disabled: Bool = false,
        clearable: Bool = false,
        filter: Bool = true,
        loading: Bool = false,
        onClear: (() -> Void)? = nil,
        onQueryChange: ((String) -> Void)? = nil,
        onCreate: ((String) -> Void)? = nil
    ) {
        self.label = label
        self.options = options
        self.multiple = false
        self.singleValue = value
        self.multipleValues = nil
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.emptyLabel = emptyLabel
        self.disabled = disabled
        self.clearable = clearable
        self.filter = filter
        self.loading = loading
        self.onClear = onClear
        self.onQueryChange = onQueryChange
        self.onCreate = onCreate
    }

    public init(
        label: String? = nil,
        options: [SelectOption<Value>],
        values: Binding<[Value]>,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        emptyLabel: String? = nil,
        disabled: Bool = false,
        clearable: Bool = false,
        filter: Bool = true,
        loading: Bool = false,
        onClear: (() -> Void)? = nil,
        onQueryChange: ((String) -> Void)? = nil,
        onCreate: ((String) -> Void)? = nil
    ) {
        self.label = label
        self.options = options
        self.multiple = true
        self.singleValue = nil
        self.multipleValues = values
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.emptyLabel = emptyLabel
        self.disabled = disabled
        self.clearable = clearable
        self.filter = filter
        self.loading = loading
        self.onClear = onClear
        self.onQueryChange = onQueryChange
        self.onCreate = onCreate
    }

    /// Toggles `target` in `current` and orders the result in `options` order.
    nonisolated public static func toggled(
        _ target: Value,
        in current: [Value],
        options: [SelectOption<Value>]
    ) -> [Value] {
        var selected = Set(current)
        if selected.contains(target) {
            selected.remove(target)
        } else {
            selected.insert(target)
        }
        var seen = Set<Value>()
        return options.map(\.value).filter {
            selected.contains($0) && seen.insert($0).inserted
        }
    }

    /// Text as the search compares it: without its case, its accents and the spaces around it.
    nonisolated private static func folded(_ text: String) -> String {
        text.trimmingCharacters(in: .whitespacesAndNewlines)
            .folding(options: [.caseInsensitive, .diacriticInsensitive], locale: .current)
    }

    /// The name of the option that `query` can create: what was typed, without the spaces around
    /// it, where neither one of `listed` nor of `chosen`, which may no longer be listed, has it.
    nonisolated static func newName(
        _ query: String,
        listed: [SelectOption<Value>],
        chosen: [SelectOption<Value>]
    ) -> String? {
        let wanted = folded(query)
        guard !wanted.isEmpty, !(listed + chosen).contains(where: { folded($0.label) == wanted })
        else { return nil }
        return query.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    /// Matches options against `query`, placing prefix matches before substring matches.
    nonisolated static func filterOptions(
        _ options: [SelectOption<Value>],
        query: String
    ) -> [SelectOption<Value>] {
        let foldedQuery = folded(query)
        guard !foldedQuery.isEmpty else { return options }
        var startsWith: [SelectOption<Value>] = []
        var contains: [SelectOption<Value>] = []
        for option in options {
            let foldedLabel = folded(option.label)
            if foldedLabel.hasPrefix(foldedQuery) {
                startsWith.append(option)
            } else if foldedLabel.contains(foldedQuery)
                || (option.description.map(folded)?.contains(foldedQuery) ?? false)
            {
                contains.append(option)
            }
        }
        return startsWith + contains
    }

    /// The chosen options of `values`. The app that searches by itself lists only what it found, so
    /// one that is not among `options` is as it was in `known`, and all stay in the order they
    /// were chosen in.
    nonisolated static func chosen(
        _ values: [Value],
        options: [SelectOption<Value>],
        known: [Value: SelectOption<Value>],
        filter: Bool
    ) -> [SelectOption<Value>] {
        var seen = Set<Value>()
        guard filter else {
            let listed = Dictionary(options.map { ($0.value, $0) }, uniquingKeysWith: { first, _ in first })
            return values.filter { seen.insert($0).inserted }.map { value in
                listed[value] ?? known[value]
                    ?? SelectOption(value: value, label: String(describing: value))
            }
        }
        let selected = Set(values)
        return options.filter { selected.contains($0.value) && seen.insert($0.value).inserted }
    }

    private var values: [Value] {
        multipleValues?.wrappedValue ?? singleValue?.wrappedValue.map { [$0] } ?? []
    }

    private var chosenOptions: [SelectOption<Value>] {
        Self.chosen(values, options: options, known: known, filter: filter)
    }

    /// What the list shows, in its order: the matches, those of a group together.
    private var listedOptions: [SelectOption<Value>] {
        let found = filter ? Self.filterOptions(options, query: query) : options
        return OptionSection.sections(of: found).flatMap(\.options)
    }

    /// Not while the options are on their way: the one that is typed may be among them.
    private func newName(besides listed: [SelectOption<Value>]) -> String? {
        guard onCreate != nil, !loading else { return nil }
        return Self.newName(query, listed: listed, chosen: chosenOptions)
    }

    private func create(_ name: String) {
        onCreate?(name)
        if multiple {
            query = ""
        } else {
            isOpen = false
        }
    }

    /// Keeps what the chosen options are called while they are listed.
    private func remember() {
        guard !filter else { return }
        let chosen = Set(values)
        for option in options where chosen.contains(option.value) {
            known[option.value] = option
        }
    }

    private func choose(_ value: Value) {
        if let option = options.first(where: { $0.value == value }) {
            known[value] = option
        }
        if multiple, let binding = multipleValues {
            let current = binding.wrappedValue
            if filter {
                binding.wrappedValue = Self.toggled(value, in: current, options: options)
            } else if current.contains(value) {
                binding.wrappedValue = current.filter { $0 != value }
            } else {
                binding.wrappedValue = current + [value]
            }
        } else if let binding = singleValue {
            binding.wrappedValue = value
            isOpen = false
        }
    }

    /// Removes `target` from `current` and orders the remaining values in `options` order.
    nonisolated static func removing(
        _ target: Value,
        from current: [Value],
        options: [SelectOption<Value>]
    ) -> [Value] {
        var selected = Set(current)
        selected.remove(target)
        var seen = Set<Value>()
        return options.map(\.value).filter {
            selected.contains($0) && seen.insert($0).inserted
        }
    }

    private func removeValue(_ value: Value) {
        guard let binding = multipleValues else { return }
        binding.wrappedValue = filter
            ? Self.removing(value, from: binding.wrappedValue, options: options)
            : binding.wrappedValue.filter { $0 != value }
    }

    /// What the control in the field does, while there is a choice to take away.
    private var clear: (() -> Void)? {
        guard clearable, !values.isEmpty else { return nil }
        return {
            singleValue?.wrappedValue = nil
            multipleValues?.wrappedValue = []
            onClear?()
        }
    }

    private func comboboxTag(option: SelectOption<Value>, inactive: Bool) -> some View {
        let c = theme.colors
        let background = inactive ? c.chipDisabledBackground : c.chipSelectedBackground
        let foreground = inactive ? c.chipDisabledText : c.chipSelectedText
        let removeHitSize = theme.sizes.badge + theme.space.s1

        return HStack(spacing: 0) {
            AcmeText.styled(
                option.label,
                variant: .footnote,
                tone: .inherit,
                color: foreground,
                lineLimit: 1
            )
            .padding(.leading, theme.space.s2_5)
            .padding(.vertical, theme.space.s1)
            .allowsHitTesting(false)
            .accessibilityHidden(true)

            SwiftUI.Button {
                guard !inactive else { return }
                removeValue(option.value)
            } label: {
                AcmeIcon(.x, size: .xs, color: foreground)
                    .frame(minWidth: removeHitSize, minHeight: removeHitSize)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .fixedSize()
            .disabled(inactive)
            .accessibilityLabel(labels.formatRemoveItem(option.label))
        }
        .background(Capsule().fill(background))
        .overlay {
            if !inactive {
                Capsule().strokeBorder(c.chipSelectedBorder, lineWidth: theme.border.widthThin)
            }
        }
    }

    private var multipleTriggerField: some View {
        let placeholder = self.placeholder ?? labels.choose
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let invalid = error != nil
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let chosen = chosenOptions

        return VStack(alignment: .leading, spacing: theme.space.s1_5) {
            if let label {
                AcmeText.styled(
                    label,
                    variant: .label,
                    tone: .inherit,
                    color: inactive ? c.textDisabled : c.textPrimary
                )
            }

            HStack(alignment: .center, spacing: theme.space.s2) {
                if chosen.isEmpty {
                    AcmeText.styled(
                        placeholder,
                        variant: .body,
                        tone: .inherit,
                        color: inactive ? c.textDisabled : c.fieldPlaceholder,
                        lineLimit: 1
                    )
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .allowsHitTesting(false)
                    .accessibilityHidden(true)
                } else {
                    TagFlowLayout(
                        horizontalSpacing: theme.space.s1_5,
                        verticalSpacing: theme.space.s1_5
                    ) {
                        ForEach(chosen) { option in
                            comboboxTag(option: option, inactive: inactive)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }

                if let clear, !inactive {
                    PickerClearButton(label: label, action: clear)
                }

                AcmeIcon(
                    .chevronsUpDown,
                    size: .sm,
                    color: inactive ? c.textDisabled : c.textTertiary
                )
                .allowsHitTesting(false)
            }
            .padding(.horizontal, theme.space.s3)
            .padding(.vertical, chosen.isEmpty ? 0 : theme.space.s1_5)
            .frame(minHeight: theme.sizes.controlMd)
            .background {
                ZStack {
                    shape.fill(inactive ? c.backgroundDisabled : c.fieldBackground)
                    SwiftUI.Button {
                        guard !inactive else { return }
                        isOpen = true
                    } label: {
                        Color.clear.contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .disabled(inactive)
                    .accessibilityLabel(label ?? placeholder)
                    .accessibilityValue(chosen.map(\.label).joined(separator: ", "))
                }
            }
            .overlay(
                shape.strokeBorder(
                    invalid ? c.fieldBorderInvalid : c.fieldBorder,
                    lineWidth: invalid ? theme.border.widthThick : theme.border.widthThin
                )
            )

            if let error {
                AcmeText(error, variant: .footnote, tone: .danger)
            } else if let description {
                AcmeText(description, variant: .footnote, tone: .secondary)
            }
        }
    }

    public var body: some View {
        let placeholder = self.placeholder ?? labels.choose
        Group {
            if multiple {
                multipleTriggerField
            } else {
                PickerTriggerField(
                    label: label,
                    displayText: chosenOptions.first?.label,
                    placeholder: placeholder,
                    description: description,
                    error: error,
                    disabled: disabled,
                    trailingIcon: .chevronsUpDown,
                    clear: clear
                ) {
                    isOpen = true
                }
            }
        }
        .onChange(of: options, initial: true) { remember() }
        .onChange(of: values) { remember() }
        .onChange(of: query) { onQueryChange?(query) }
        .onChange(of: isOpen) { if !isOpen { query = "" } }
        .background(
            AcmeBottomSheet(open: $isOpen, title: label ?? placeholder) {
                let listed = listedOptions
                let newName = newName(besides: listed)
                let selectedValues = multiple ? Set(multipleValues?.wrappedValue ?? []) : []
                VStack(spacing: theme.space.s3) {
                    AcmeSearchField(
                        value: $query,
                        placeholder: placeholder,
                        autoFocus: true,
                        onSubmit: {
                            if let first = listed.first(where: { !$0.disabled }) {
                                choose(first.value)
                                if multiple {
                                    query = ""
                                }
                            } else if let newName {
                                create(newName)
                            }
                        }
                    )
                    .padding(.horizontal, theme.space.s4)

                    if listed.isEmpty && newName == nil {
                        AcmeText(
                            loading ? labels.stateLoading : emptyLabel ?? labels.noMatches,
                            variant: .detail,
                            tone: .secondary,
                            alignment: .center
                        )
                        .padding(theme.space.s6)
                        .frame(maxWidth: .infinity)
                    } else {
                        PickerOptionList(
                            options: listed,
                            added: newName.map { name in
                                AddedRow(title: labels.formatCreateOption(name)) { create(name) }
                            },
                            maxHeight: 320,
                            isSelected: { value in
                                multiple
                                    ? selectedValues.contains(value)
                                    : singleValue?.wrappedValue == value
                            },
                            onSelect: choose
                        )
                    }

                    if multiple {
                        AcmeButton(labels.done, variant: .primary, size: .md, fullWidth: true) {
                            isOpen = false
                        }
                        .padding(.horizontal, theme.space.s4)
                    }
                }
            }
        )
    }
}

private struct TagFlowLayout: Layout {
    let horizontalSpacing: CGFloat
    let verticalSpacing: CGFloat

    func sizeThatFits(
        proposal: ProposedViewSize,
        subviews: Subviews,
        cache: inout ()
    ) -> CGSize {
        let maxWidth = proposal.width.map { Swift.max(0, $0) } ?? .infinity
        let itemProposal = ProposedViewSize(
            width: maxWidth.isFinite ? maxWidth : nil,
            height: nil
        )
        var x: CGFloat = 0
        var y: CGFloat = 0
        var rowHeight: CGFloat = 0
        var totalWidth: CGFloat = 0

        for subview in subviews {
            let measured = subview.sizeThatFits(itemProposal)
            let width = maxWidth.isFinite ? min(measured.width, maxWidth) : measured.width
            let height = measured.height
            if x > 0 && x + width > maxWidth {
                x = 0
                y += rowHeight + verticalSpacing
                rowHeight = 0
            }
            rowHeight = max(rowHeight, height)
            x += width
            totalWidth = max(totalWidth, x)
            x += horizontalSpacing
        }
        return CGSize(
            width: proposal.width ?? totalWidth,
            height: y + rowHeight
        )
    }

    func placeSubviews(
        in bounds: CGRect,
        proposal: ProposedViewSize,
        subviews: Subviews,
        cache: inout ()
    ) {
        let maxWidth = Swift.max(0, bounds.width)
        let itemProposal = ProposedViewSize(width: maxWidth, height: nil)
        var x = bounds.minX
        var y = bounds.minY
        var rowHeight: CGFloat = 0

        for subview in subviews {
            let measured = subview.sizeThatFits(itemProposal)
            let placedSize = CGSize(width: min(measured.width, maxWidth), height: measured.height)
            if x > bounds.minX && x + placedSize.width > bounds.maxX {
                x = bounds.minX
                y += rowHeight + verticalSpacing
                rowHeight = 0
            }
            subview.place(
                at: CGPoint(x: x, y: y),
                anchor: .topLeading,
                proposal: ProposedViewSize(placedSize)
            )
            rowHeight = max(rowHeight, placedSize.height)
            x += placedSize.width + horizontalSpacing
        }
    }
}
