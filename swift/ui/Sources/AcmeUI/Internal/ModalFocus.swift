import UIKit

/// Moves the focus of assistive technology into something that opens over the app, and back to
/// where it was as that closes.
@MainActor
final class ModalFocus {
    private var before: Any?
    private let focused: () -> Any?
    private let move: (Any?) -> Void

    init(
        focused: @escaping () -> Any? = { UIAccessibility.focusedElement(using: nil) },
        move: @escaping (Any?) -> Void = {
            UIAccessibility.post(notification: .screenChanged, argument: $0)
        }
    ) {
        self.focused = focused
        self.move = move
    }

    /// Before the overlay is there, while the focus is still on what opened it.
    func opens() {
        before = focused()
    }

    /// To the first element of what is modal now: the overlay as it appears, and again when it
    /// shows something else.
    func enters() {
        move(nil)
    }

    func closes() {
        move(before)
        before = nil
    }
}
