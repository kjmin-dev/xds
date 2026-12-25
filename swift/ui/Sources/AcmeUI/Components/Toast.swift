import SwiftUI
import UIKit

public struct ToastAction {
    public let label: String
    public let onPress: () -> Void

    public init(label: String, onPress: @escaping () -> Void) {
        self.label = label
        self.onPress = onPress
    }
}

/// Transient notification bar on an inverse surface with optional action button and auto-dismiss.
public struct AcmeToast: View {
    @Binding private var open: Bool
    private let message: String
    private let action: ToastAction?
    private let duration: TimeInterval?
    private let onClose: (() -> Void)?

    @Environment(\.acmeTheme) private var theme

    public init(
        open: Binding<Bool>,
        message: String,
        action: ToastAction? = nil,
        duration: TimeInterval? = nil,
        onClose: (() -> Void)? = nil
    ) {
        self._open = open
        self.message = message
        self.action = action
        self.duration = duration
        self.onClose = onClose
    }

    public var body: some View {
        if open {
            AcmeToastBanner(
                message: message,
                actionLabel: action?.label,
                onAction: {
                    action?.onPress()
                    open = false
                    onClose?()
                }
            )
            .task(id: open) {
                UIAccessibility.post(notification: .announcement, argument: message)
                let delay = duration ?? theme.motion.durationToast
                guard delay > 0 else { return }
                try? await Task.sleep(for: .seconds(delay))
                if !Task.isCancelled && open {
                    open = false
                    onClose?()
                }
            }
        }
    }
}

/// Visual toast surface shared by `AcmeToast` and `AcmeToastQueue`.
public struct AcmeToastBanner: View {
    private let message: String
    private let actionLabel: String?
    private let onAction: (() -> Void)?

    @Environment(\.acmeTheme) private var theme

    public init(
        message: String,
        actionLabel: String? = nil,
        onAction: (() -> Void)? = nil
    ) {
        self.message = message
        self.actionLabel = actionLabel
        self.onAction = onAction
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        HStack(spacing: theme.space.s3) {
            AcmeText.styled(message, variant: .detail, tone: .inherit, color: c.toastText)
                .frame(maxWidth: .infinity, alignment: .leading)

            if let actionLabel, let onAction {
                SwiftUI.Button(action: onAction) {
                    AcmeText.styled(
                        actionLabel,
                        variant: .label,
                        tone: .inherit,
                        color: c.toastAction,
                        lineLimit: 1
                    )
                    .frame(minHeight: theme.sizes.targetMin)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, theme.space.s4)
        .padding(.vertical, theme.space.s3)
        .frame(maxWidth: theme.sizes.toast)
        .background(shape.fill(c.toastBackground))
        .acmeShadow(theme.shadow.raised)
        .accessibilityElement(children: .contain)
    }
}
