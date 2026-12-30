import SwiftUI
import UIKit

/// What a toast reports: something that went well, that went wrong, or neither.
public enum ToastTone: String, Sendable, Hashable, CaseIterable {
    case neutral
    case info
    case success
    case warning
    case danger
}

public struct ToastAction {
    public let label: String
    public let onPress: () -> Void

    public init(label: String, onPress: @escaping () -> Void) {
        self.label = label
        self.onPress = onPress
    }
}

/// Transient notification bar on an inverse surface with optional action button and auto-dismiss.
///
/// Each `tone` but `neutral` puts its own mark before the message. Assistive technology reads the
/// message alone, so say there what went wrong.
public struct AcmeToast: View {
    @Binding private var open: Bool
    private let message: String
    private let tone: ToastTone?
    private let action: ToastAction?
    private let duration: TimeInterval?
    private let onClose: (() -> Void)?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults

    public init(
        open: Binding<Bool>,
        message: String,
        tone: ToastTone? = nil,
        action: ToastAction? = nil,
        duration: TimeInterval? = nil,
        onClose: (() -> Void)? = nil
    ) {
        self._open = open
        self.message = message
        self.tone = tone
        self.action = action
        self.duration = duration
        self.onClose = onClose
    }

    public var body: some View {
        if open {
            AcmeToastBanner(
                message: message,
                tone: tone ?? defaults.toast.tone ?? .neutral,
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
    private let tone: ToastTone
    private let actionLabel: String?
    private let onAction: (() -> Void)?

    @Environment(\.acmeTheme) private var theme

    public init(
        message: String,
        tone: ToastTone = .neutral,
        actionLabel: String? = nil,
        onAction: (() -> Void)? = nil
    ) {
        self.message = message
        self.tone = tone
        self.actionLabel = actionLabel
        self.onAction = onAction
    }

    private var mark: (icon: IconName, color: Color)? {
        let c = theme.colors
        return switch tone {
        case .neutral: nil
        case .info: (BannerTone.info.icon, c.toastInfo)
        case .success: (BannerTone.success.icon, c.toastSuccess)
        case .warning: (BannerTone.warning.icon, c.toastWarning)
        case .danger: (BannerTone.danger.icon, c.toastDanger)
        }
    }

    public var body: some View {
        let c = theme.colors
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)

        HStack(spacing: theme.space.s3) {
            if let mark {
                AcmeIcon(mark.icon, size: .md, color: mark.color)
                    // Closer to its message than the action is.
                    .padding(.trailing, -theme.space.s1)
            }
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
