import SwiftUI

/// Searchable option picker supporting single or multiple selection (with removable tags).
/// On touch clients, opens a bottom sheet with a search field at top over full list rows.
public struct AcmeCombobox<Value: Hashable & Sendable>: View {
    private let label: String?
    private let options: [SelectOption<Value>]
    private let multiple: Bool
    private let singleValue: Binding<Value?>?
    private let multipleValues: Binding<[Value]>?
    private let placeholder: String
    private let description: String?
    private let error: String?
    private let emptyLabel: String?
    private let disabled: Bool

    @State private var isOpen = false
    @State private var query = ""
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.isEnabled) private var isEnabled

    public init(
        label: String? = nil,
        options: [SelectOption<Value>],
        value: Binding<Value?>,
        placeholder: String = "Search options",
        description: String? = nil,
        error: String? = nil,
        emptyLabel: String? = nil,
        disabled: Bool = false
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
    }

    public init(
        label: String? = nil,
        options: [SelectOption<Value>],
        values: Binding<[Value]>,
        placeholder: String = "Search options",
        description: String? = nil,
        error: String? = nil,
        emptyLabel: String? = nil,
        disabled: Bool = false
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

    /// Matches options against `query`, placing prefix matches before substring matches.
    nonisolated static func filterOptions(
        _ options: [SelectOption<Value>],
        query: String
    ) -> [SelectOption<Value>] {
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return options }
        let foldedQuery = trimmed.folding(
            options: [.caseInsensitive, .diacriticInsensitive],
            locale: .current
        )
        var startsWith: [SelectOption<Value>] = []
        var contains: [SelectOption<Value>] = []
        for option in options {
            let foldedLabel = option.label.folding(
                options: [.caseInsensitive, .diacriticInsensitive],
                locale: .current
            )
            if foldedLabel.hasPrefix(foldedQuery) {
                startsWith.append(option)
            } else if foldedLabel.contains(foldedQuery)
                || (option.description?.folding(
                    options: [.caseInsensitive, .diacriticInsensitive],
                    locale: .current
                ).contains(foldedQuery) ?? false)
            {
                contains.append(option)
            }
        }
        return startsWith + contains
    }

    private var singleDisplayText: String? {
        guard let value = singleValue?.wrappedValue else { return nil }
        return options.first(where: { $0.value == value })?.label
    }

    private var chosenOptions: [SelectOption<Value>] {
        guard let values = multipleValues?.wrappedValue, !values.isEmpty else { return [] }
        let selected = Set(values)
        var seen = Set<Value>()
        return options.filter { selected.contains($0.value) && seen.insert($0.value).inserted }
    }

    private var filteredOptions: [SelectOption<Value>] {
        Self.filterOptions(options, query: query)
    }

    private func isSelected(_ value: Value) -> Bool {
        if multiple {
            return multipleValues?.wrappedValue.contains(value) ?? false
        }
        return singleValue?.wrappedValue == value
    }

    private func choose(_ value: Value) {
        if multiple, let binding = multipleValues {
            binding.wrappedValue = Self.toggled(value, in: binding.wrappedValue, options: options)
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
        binding.wrappedValue = Self.removing(value, from: binding.wrappedValue, options: options)
    }

    private func comboboxTag(option: SelectOption<Value>, inactive: Bool) -> some View {
        let c = theme.colors
        let background = inactive ? c.chipDisabledBackground : c.chipSelectedBackground
        let foreground = inactive ? c.chipDisabledText : c.chipSelectedText
        let removeHitSize = theme.sizes.badge + theme.space.s1

        return HStack(spacing: 0) {
            AcmeText(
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
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let invalid = error != nil
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let chosen = chosenOptions

        return VStack(alignment: .leading, spacing: theme.space.s1_5) {
            if let label {
                AcmeText(
                    label,
                    variant: .label,
                    tone: .inherit,
                    color: inactive ? c.textDisabled : c.textPrimary
                )
            }

            HStack(alignment: .center, spacing: theme.space.s2) {
                if chosen.isEmpty {
                    AcmeText(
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
                        query = ""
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
        Group {
            if multiple {
                multipleTriggerField
            } else {
                PickerTriggerField(
                    label: label,
                    displayText: singleDisplayText,
                    placeholder: placeholder,
                    description: description,
                    error: error,
                    disabled: disabled,
                    trailingIcon: .chevronsUpDown
                ) {
                    query = ""
                    isOpen = true
                }
            }
        }
        .background(
            AcmeBottomSheet(open: $isOpen, title: label ?? placeholder) {
                let filtered = filteredOptions
                let selectedValues = multiple ? Set(multipleValues?.wrappedValue ?? []) : []
                VStack(spacing: theme.space.s3) {
                    AcmeSearchField(
                        value: $query,
                        placeholder: placeholder,
                        autoFocus: true,
                        onSubmit: {
                            if let first = filtered.first(where: { !$0.disabled }) {
                                choose(first.value)
                                if multiple {
                                    query = ""
                                }
                            }
                        }
                    )
                    .padding(.horizontal, theme.space.s4)

                    if filtered.isEmpty {
                        AcmeText(
                            emptyLabel ?? labels.noMatches,
                            variant: .detail,
                            tone: .secondary,
                            alignment: .center
                        )
                        .padding(theme.space.s6)
                        .frame(maxWidth: .infinity)
                    } else {
                        ScrollView(.vertical) {
                            LazyVStack(spacing: 0) {
                                ForEach(filtered) { option in
                                    let selected = multiple
                                        ? selectedValues.contains(option.value)
                                        : singleValue?.wrappedValue == option.value
                                    AcmeListRow(
                                        title: option.label,
                                        description: option.description,
                                        disabled: option.disabled,
                                        selected: selected,
                                        onPress: { choose(option.value) }
                                    ) {
                                        if selected {
                                            AcmeIcon(
                                                .check,
                                                size: .sm,
                                                color: theme.colors.accentDefault
                                            )
                                        }
                                    }
                                }
                            }
                        }
                        .frame(maxHeight: 320)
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
