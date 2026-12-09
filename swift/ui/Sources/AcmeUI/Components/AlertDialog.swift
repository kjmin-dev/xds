import SwiftUI

public enum AlertDialogTone: String, Sendable, Equatable, Hashable, CaseIterable {
    case `default`
    case danger
}

/// Confirmation dialog requiring an explicit confirm or cancel decision.
public struct AcmeAlertDialog: View {
    private let open: Bool
    private let title: String
    private let description: String?
    private let tone: AlertDialogTone?
    private let confirmLabel: String?
    private let cancelLabel: String?
    private let loading: Bool
    private let onConfirm: (() -> Void)?
    private let onCancel: (() -> Void)?
    private let onOpenChange: ((Bool) -> Void)?

    @Environment(\.acmeLabels) private var labels
    @Environment(\.acmeDefaults) private var defaults

    public init(
        open: Bool,
        title: String,
        description: String? = nil,
        tone: AlertDialogTone? = nil,
        confirmLabel: String? = nil,
        cancelLabel: String? = nil,
        loading: Bool = false,
        onConfirm: (() -> Void)? = nil,
        onCancel: (() -> Void)? = nil,
        onOpenChange: ((Bool) -> Void)? = nil
    ) {
        self.open = open
        self.title = title
        self.description = description
        self.tone = tone
        self.confirmLabel = confirmLabel
        self.cancelLabel = cancelLabel
        self.loading = loading
        self.onConfirm = onConfirm
        self.onCancel = onCancel
        self.onOpenChange = onOpenChange
    }

    private func handleCancel() {
        guard !loading else { return }
        onCancel?()
        onOpenChange?(false)
    }

    public var body: some View {
        let resolvedTone = tone ?? defaults.alertDialog.tone ?? .default
        let binding = Binding<Bool>(
            get: { open },
            set: { next in
                if !next {
                    handleCancel()
                } else {
                    onOpenChange?(true)
                }
            }
        )

        AcmeDialog(
            open: binding,
            title: title,
            description: description,
            dismissible: false,
            onClose: handleCancel
        ) {
            EmptyView()
        } actions: {
            AcmeButton(
                cancelLabel ?? labels.cancel,
                variant: .secondary,
                disabled: loading
            ) {
                handleCancel()
            }
            AcmeButton(
                confirmLabel ?? labels.confirm,
                variant: resolvedTone == .danger ? .danger : .primary,
                loading: loading
            ) {
                onConfirm?()
            }
        }
    }
}
