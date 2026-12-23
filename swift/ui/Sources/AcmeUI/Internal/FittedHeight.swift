import SwiftUI

extension View {
    /// Gives a scroll view the height of its content, up to `maxHeight` and to the height it is
    /// offered. On its own a scroll view takes all of that height, which leaves empty space under
    /// content that is shorter.
    func fittedHeight(max maxHeight: CGFloat = .infinity) -> some View {
        FittedHeightLayout(maxHeight: maxHeight) { self }
    }
}

/// The rows of a scroll view with a `fittedHeight`. Only a long list makes its rows as they come
/// into view: a `LazyVStack` estimates its height, which would cut a short list off or leave space
/// under it where its rows differ in height.
struct FittedRows<Rows: View>: View {
    let count: Int
    @ViewBuilder let rows: () -> Rows

    var body: some View {
        if count >= 50 {
            LazyVStack(spacing: 0, content: rows)
        } else {
            VStack(spacing: 0, content: rows)
        }
    }
}

private struct FittedHeightLayout: Layout {
    let maxHeight: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        guard let scrollView = subviews.first else { return .zero }
        let content = scrollView.sizeThatFits(ProposedViewSize(width: proposal.width, height: nil))
        // No height is offered inside another vertical scroll view. That one scrolls the content,
        // so it keeps its whole height.
        guard let offered = proposal.height else { return content }
        return CGSize(width: content.width, height: min(content.height, maxHeight, offered))
    }

    func placeSubviews(
        in bounds: CGRect,
        proposal: ProposedViewSize,
        subviews: Subviews,
        cache: inout ()
    ) {
        subviews.first?.place(at: bounds.origin, proposal: ProposedViewSize(bounds.size))
    }
}
