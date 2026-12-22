import SwiftUI

/// Collapses long content to a bounded number of lines with a localized Show more / Show less toggle.
public struct AcmeSpoiler<Content: View>: View {
    private let label: String
    private let maxLines: Int
    private let expanded: Bool?
    private let defaultExpanded: Bool
    private let expandLabel: String?
    private let collapseLabel: String?
    private let onExpandedChange: ((Bool) -> Void)?
    private let content: () -> Content

    @State private var uncontrolledExpanded: Bool
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        label: String,
        maxLines: Int = 3,
        expanded: Bool? = nil,
        defaultExpanded: Bool = false,
        expandLabel: String? = nil,
        collapseLabel: String? = nil,
        onExpandedChange: ((Bool) -> Void)? = nil,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.label = label
        self.maxLines = max(1, maxLines)
        self.expanded = expanded
        self.defaultExpanded = defaultExpanded
        self.expandLabel = expandLabel
        self.collapseLabel = collapseLabel
        self.onExpandedChange = onExpandedChange
        self.content = content
        self._uncontrolledExpanded = State(initialValue: defaultExpanded)
    }

    private var isExpanded: Bool {
        expanded ?? uncontrolledExpanded
    }

    private func toggle() {
        let next = !isExpanded
        if expanded == nil {
            uncontrolledExpanded = next
        }
        onExpandedChange?(next)
    }

    public var body: some View {
        let toggleText = isExpanded
            ? (collapseLabel ?? labels.showLess)
            : (expandLabel ?? labels.showMore)

        VStack(alignment: .leading, spacing: theme.space.s2) {
            content()
                .lineLimit(isExpanded ? nil : maxLines)

            AcmeButton(
                toggleText,
                variant: .ghost,
                size: .sm,
                action: toggle
            )
            .accessibilityLabel("\(toggleText): \(label)")
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }
}
