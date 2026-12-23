import SwiftUI

extension View {
    /// Opens something on a long press, beside the view's own action on a tap.
    func longPressOpens(_ isPresented: Binding<Bool>) -> some View {
        modifier(LongPressOpens(isPresented: isPresented))
    }
}

private struct LongPressOpens: ViewModifier {
    @Binding var isPresented: Bool
    @State private var held = false

    func body(content: Content) -> some View {
        content
            .contentShape(Rectangle())
            // A long press recognized beside the view's own gesture leaves that one alive, so
            // lifting the finger would also run its action. Nothing but disabling the view
            // cancels a press already under way, so it is disabled from the moment the press is
            // long till the finger lifts.
            .disabled(held)
            .simultaneousGesture(
                LongPressGesture()
                    .onEnded { _ in
                        held = true
                        isPresented = true
                    }
                    // The drag is only there to end when the finger lifts.
                    .sequenced(before: DragGesture(minimumDistance: 0))
                    .onEnded { _ in held = false }
            )
            // A gesture the system cancels never ends, and may not leave the view disabled once
            // what it opened has closed.
            .onChange(of: isPresented) { _, open in
                if !open { held = false }
            }
    }
}
