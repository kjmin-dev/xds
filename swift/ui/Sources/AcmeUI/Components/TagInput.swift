import SwiftUI

public enum TagInputSize: String, Sendable, Equatable, Hashable, CaseIterable {
    case sm
    case md
}

/// What a tag input takes as a tag and what it suggests.
struct TagRules {
    var maxTags: Int?
    var allowDuplicates: Bool

    func isFull(_ tags: [String]) -> Bool {
        maxTags.map { tags.count >= $0 } ?? false
    }

    private func contains(_ tags: [String], _ tag: String) -> Bool {
        tags.contains { $0.caseInsensitiveCompare(tag) == .orderedSame }
    }

    /// The tags with what was typed as one more, or `nil` where the field does not take it.
    func adding(_ typed: String, to tags: [String]) -> [String]? {
        let tag = typed.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !tag.isEmpty, !isFull(tags), allowDuplicates || !contains(tags, tag) else { return nil }
        return tags + [tag]
    }

    /// Those that hold what is typed, whatever its case, without the ones chosen already.
    func suggestions(_ all: [String], typed: String, tags: [String]) -> [String] {
        guard !isFull(tags) else { return [] }
        let query = typed.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        var seen: Set<String> = []
        return all.filter { item in
            (allowDuplicates || !contains(tags, item))
                && (query.isEmpty || item.lowercased().contains(query))
                && seen.insert(item).inserted
        }
    }
}

/// Input that manages a list of removable tag chips. While it has the focus it lists the
/// suggestions that hold what is typed. With a hardware keyboard the arrows move through them,
/// Return adds the one they are on, and Escape closes the list.
public struct AcmeTagInput: View {
    private let label: String
    private let values: [String]?
    private let defaultValues: [String]
    private let suggestions: [String]
    private let placeholder: String?
    private let description: String?
    private let error: String?
    private let maxTags: Int?
    private let allowDuplicates: Bool
    private let disabled: Bool
    private let size: TagInputSize?
    private let removeLabel: String?
    private let onValuesChange: (([String]) -> Void)?

    @State private var uncontrolled: [String]
    @State private var draft = ""
    /// The suggestion the arrows are on, and whether Escape closed the list.
    @State private var active: String?
    @State private var closed = false
    @FocusState private var focused: Bool
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.acmeDefaults) private var defaults

    public init(
        label: String,
        values: [String]? = nil,
        defaultValues: [String] = [],
        suggestions: [String] = [],
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        maxTags: Int? = nil,
        allowDuplicates: Bool = false,
        disabled: Bool = false,
        size: TagInputSize? = nil,
        removeLabel: String? = nil,
        onValuesChange: (([String]) -> Void)? = nil
    ) {
        self.label = label
        self.values = values
        self.defaultValues = defaultValues
        self.suggestions = suggestions
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.maxTags = maxTags
        self.allowDuplicates = allowDuplicates
        self.disabled = disabled
        self.size = size
        self.removeLabel = removeLabel
        self.onValuesChange = onValuesChange
        self._uncontrolled = State(initialValue: defaultValues)
    }

    private var current: [String] {
        values ?? uncontrolled
    }

    private var rules: TagRules {
        TagRules(maxTags: maxTags, allowDuplicates: allowDuplicates)
    }

    private var shownSuggestions: [String] {
        guard focused, !closed, !disabled else { return [] }
        return rules.suggestions(suggestions, typed: draft, tags: current)
    }

    /// Moves to the next suggestion, or the one before, and around at the ends.
    private func move(_ offset: Int) -> KeyPress.Result {
        closed = false
        let shown = shownSuggestions
        guard !shown.isEmpty else { return .ignored }
        let from = active.flatMap(shown.firstIndex) ?? (offset > 0 ? -1 : shown.count)
        active = shown[(from + offset + shown.count) % shown.count]
        return .handled
    }

    private func commit(_ raw: String) {
        guard !disabled, let next = rules.adding(raw, to: current) else { return }
        if values == nil {
            uncontrolled = next
        }
        onValuesChange?(next)
        draft = ""
        active = nil
    }

    private func removeAt(_ index: Int) {
        guard !disabled, current.indices.contains(index) else { return }
        var next = current
        next.remove(at: index)
        if values == nil {
            uncontrolled = next
        }
        onValuesChange?(next)
    }

    private struct IndexedTag: Identifiable {
        let index: Int
        let value: String
        let id: String
    }

    private var indexedTags: [IndexedTag] {
        var counts: [String: Int] = [:]
        return current.enumerated().map { index, tag in
            let occurrence = counts[tag, default: 0]
            counts[tag] = occurrence + 1
            return IndexedTag(index: index, value: tag, id: "\(tag)#\(occurrence)")
        }
    }

    public var body: some View {
        let c = theme.colors
        let resolvedSize = size ?? defaults.tagInput.size ?? .md
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let borderColor = error != nil ? c.fieldBorderInvalid : c.fieldBorder
        let paddingV = resolvedSize == .sm ? theme.space.s1 : theme.space.s2
        let removeTemplate = removeLabel ?? labels.removeItem

        VStack(alignment: .leading, spacing: theme.space.s1) {
            AcmeText(label, variant: .label, tone: .primary)

            VStack(alignment: .leading, spacing: theme.space.s2) {
                if !current.isEmpty {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: theme.space.s1) {
                            ForEach(indexedTags) { item in
                                AcmeChip(
                                    item.value,
                                    iconStart: .x,
                                    disabled: disabled
                                ) {
                                    removeAt(item.index)
                                }
                                .accessibilityLabel(
                                    removeTemplate.replacingOccurrences(of: "{name}", with: item.value)
                                )
                            }
                        }
                    }
                }
                SwiftUI.TextField(placeholder ?? "", text: $draft)
                    .font(.system(size: theme.typography.body.fontSize))
                    .foregroundStyle(c.fieldText)
                    .accessibilityLabel(label)
                    .focused($focused)
                    .disabled(disabled || rules.isFull(current))
                    .onSubmit {
                        let typed = active ?? draft
                        commit(typed)
                        // The next tag goes on in the same field, which Return would leave.
                        if !typed.isEmpty { focused = true }
                    }
                    .onChange(of: draft) { _, next in
                        closed = false
                        active = nil
                        if next.hasSuffix(",") {
                            // The comma ends a tag, and is never a part of one.
                            let typed = String(next.dropLast())
                            draft = typed
                            commit(typed)
                        }
                    }
                    .onKeyPress(.downArrow) { move(1) }
                    .onKeyPress(.upArrow) { move(-1) }
                    .onKeyPress(.escape) {
                        guard !shownSuggestions.isEmpty else { return .ignored }
                        closed = true
                        active = nil
                        return .handled
                    }
            }
            .padding(.horizontal, theme.space.s2)
            .padding(.vertical, paddingV)
            .background(c.fieldBackground)
            .clipShape(shape)
            .overlay(
                shape.strokeBorder(borderColor, lineWidth: theme.border.widthThin)
            )
            .opacity(disabled ? 0.5 : 1)

            if !shownSuggestions.isEmpty {
                suggestionList(shownSuggestions)
            }

            if let description, error == nil {
                AcmeText(description, variant: .detail, tone: .secondary)
            }
            if let error {
                AcmeText(error, variant: .detail, tone: .danger)
            }
        }
    }

    /// How many suggestions show before the list scrolls.
    private static var rowsShown: Int { 4 }

    @ViewBuilder
    private func suggestionList(_ shown: [String]) -> some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        Group {
            if shown.count > Self.rowsShown {
                ScrollView(.vertical) { suggestionRows(shown) }
                    // A part of the next row too, which tells that there are more.
                    .frame(height: theme.sizes.targetMin * (CGFloat(Self.rowsShown) + 0.5))
            } else {
                suggestionRows(shown)
            }
        }
        .background(c.menuBackground)
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.menuBorder, lineWidth: theme.border.widthThin))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }

    private func suggestionRows(_ shown: [String]) -> some View {
        FittedRows(count: shown.count) {
            ForEach(shown, id: \.self) { item in
                SwiftUI.Button {
                    commit(item)
                    focused = true
                } label: {
                    AcmeText(item, variant: .body, tone: .primary)
                        .padding(.horizontal, theme.space.s3)
                        .frame(maxWidth: .infinity, minHeight: theme.sizes.targetMin, alignment: .leading)
                        .background(item == active ? theme.colors.menuItemBackgroundHover : .clear)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(item == active ? .isSelected : [])
            }
        }
    }
}
