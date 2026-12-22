import SwiftUI

public enum TagInputSize: String, Sendable, Equatable, Hashable, CaseIterable {
    case sm
    case md
}

/// Input that manages a list of removable tag chips.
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

    private var atLimit: Bool {
        if let maxTags { return current.count >= maxTags }
        return false
    }

    private func commit(_ raw: String) {
        let nextTag = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !nextTag.isEmpty, !atLimit, !disabled else { return }
        if !allowDuplicates && current.contains(where: { $0.caseInsensitiveCompare(nextTag) == .orderedSame }) {
            return
        }
        let next = current + [nextTag]
        if values == nil {
            uncontrolled = next
        }
        onValuesChange?(next)
        draft = ""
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
                                .accessibilityHint(
                                    removeTemplate.replacingOccurrences(of: "{name}", with: item.value)
                                )
                            }
                        }
                    }
                }
                SwiftUI.TextField(placeholder ?? "", text: $draft)
                    .font(.system(size: theme.typography.body.fontSize))
                    .foregroundStyle(c.fieldText)
                    .disabled(disabled || atLimit)
                    .onSubmit {
                        commit(draft)
                    }
                    .onChange(of: draft) { _, next in
                        if next.hasSuffix(",") {
                            commit(String(next.dropLast()))
                        }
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

            if let description, error == nil {
                AcmeText(description, variant: .detail, tone: .secondary)
            }
            if let error {
                AcmeText(error, variant: .detail, tone: .danger)
            }
        }
    }
}
