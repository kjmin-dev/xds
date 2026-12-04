import SwiftUI
import UIKit

public struct ToastEntry: Identifiable {
    public let id: String
    public let message: String
    public let actionLabel: String?
    public let onAction: (() -> Void)?
    public let duration: TimeInterval?

    public init(
        id: String = UUID().uuidString,
        message: String,
        actionLabel: String? = nil,
        onAction: (() -> Void)? = nil,
        duration: TimeInterval? = nil
    ) {
        self.id = id
        self.message = message
        self.actionLabel = actionLabel
        self.onAction = onAction
        self.duration = duration
    }
}

/// Displays a queue of toasts one at a time, advancing automatically or when dismissed.
public struct AcmeToastQueue: View {
    private let toasts: [ToastEntry]
    private let onClose: (String) -> Void

    @Environment(\.acmeTheme) private var theme

    public init(toasts: [ToastEntry], onClose: @escaping (String) -> Void) {
        self.toasts = toasts
        self.onClose = onClose
    }

    public var body: some View {
        if let current = toasts.first {
            AcmeToastBanner(
                message: current.message,
                actionLabel: current.actionLabel,
                onAction: {
                    current.onAction?()
                    onClose(current.id)
                }
            )
            .id(current.id)
            .task(id: current.id) {
                UIAccessibility.post(notification: .announcement, argument: current.message)
                let delay = current.duration ?? theme.motion.durationToast
                guard delay > 0 else { return }
                try? await Task.sleep(for: .seconds(delay))
                if !Task.isCancelled {
                    onClose(current.id)
                }
            }
        }
    }
}
