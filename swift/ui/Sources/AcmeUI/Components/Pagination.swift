import SwiftUI

/// Page selector with localized previous/next controls and truncated page indices.
public struct AcmePagination: View {
    private let count: Int
    @Binding private var value: Int
    private let label: String?
    private let previousLabel: String?
    private let nextLabel: String?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        count: Int,
        value: Binding<Int>,
        label: String? = nil,
        previousLabel: String? = nil,
        nextLabel: String? = nil
    ) {
        self.count = max(1, count)
        self._value = value
        self.label = label
        self.previousLabel = previousLabel
        self.nextLabel = nextLabel
    }

    private enum PageEntry: Hashable {
        case page(Int)
        case gap(Int)
    }

    private var entries: [PageEntry] {
        let total = count
        let current = max(1, min(total, value))
        if total <= 7 {
            return (1...total).map { .page($0) }
        }
        var result: [PageEntry] = [.page(1)]
        let start = max(2, current - 1)
        let end = min(total - 1, current + 1)
        if start > 2 { result.append(.gap(1)) }
        for page in start...end { result.append(.page(page)) }
        if end < total - 1 { result.append(.gap(2)) }
        result.append(.page(total))
        return result
    }

    public var body: some View {
        let c = theme.colors
        let current = max(1, min(count, value))
        let side = theme.sizes.controlSm

        HStack(spacing: theme.space.s1) {
            AcmeIconButton(
                icon: .chevronLeft,
                label: previousLabel ?? labels.previousPage,
                variant: .ghost,
                size: .sm,
                disabled: current <= 1
            ) {
                value = max(1, current - 1)
            }

            ForEach(entries, id: \.self) { entry in
                switch entry {
                case .page(let page):
                    let isCurrent = page == current
                    SwiftUI.Button {
                        value = page
                    } label: {
                        AcmeText.styled(
                            "\(page)",
                            variant: .label,
                            tone: .inherit,
                            color: isCurrent ? c.paginationTextCurrent : c.paginationText
                        )
                        .frame(minWidth: side, minHeight: side)
                        .background(
                            RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
                                .fill(isCurrent ? c.paginationBackgroundCurrent : .clear)
                        )
                        .overlay {
                            if isCurrent {
                                RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
                                    .strokeBorder(
                                        c.paginationBorderCurrent,
                                        lineWidth: theme.border.widthThin
                                    )
                            }
                        }
                        .frame(minWidth: theme.sizes.targetMin, minHeight: theme.sizes.targetMin)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(page)")
                    .accessibilityAddTraits(isCurrent ? [.isButton, .isSelected] : .isButton)

                case .gap:
                    AcmeText.styled("…", variant: .label, tone: .inherit, color: c.paginationGap)
                        .frame(minWidth: theme.space.s5)
                        .accessibilityHidden(true)
                }
            }

            AcmeIconButton(
                icon: .chevronRight,
                label: nextLabel ?? labels.nextPage,
                variant: .ghost,
                size: .sm,
                disabled: current >= count
            ) {
                value = min(count, current + 1)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label ?? labels.pagination)
    }
}
