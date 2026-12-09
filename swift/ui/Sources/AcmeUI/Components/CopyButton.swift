import SwiftUI
#if canImport(UIKit)
import UIKit
#elseif canImport(AppKit)
import AppKit
#endif

public enum CopyButtonVariant: String, Sendable, Equatable, Hashable, CaseIterable {
    case secondary
    case ghost
}

public enum CopyButtonSize: String, Sendable, Equatable, Hashable, CaseIterable {
    case sm
    case md
}

/// Button that copies a string to the system pasteboard and briefly shows confirmation.
public struct AcmeCopyButton: View {
    private let value: String
    private let label: String?
    private let copiedLabel: String?
    private let variant: CopyButtonVariant?
    private let size: CopyButtonSize?
    private let disabled: Bool
    private let copiedDuration: Int
    private let onCopy: ((String) -> Void)?

    @State private var copied = false
    @Environment(\.acmeLabels) private var labels
    @Environment(\.acmeDefaults) private var defaults

    public init(
        value: String,
        label: String? = nil,
        copiedLabel: String? = nil,
        variant: CopyButtonVariant? = nil,
        size: CopyButtonSize? = nil,
        disabled: Bool = false,
        copiedDuration: Int = 2000,
        onCopy: ((String) -> Void)? = nil
    ) {
        self.value = value
        self.label = label
        self.copiedLabel = copiedLabel
        self.variant = variant
        self.size = size
        self.disabled = disabled
        self.copiedDuration = copiedDuration
        self.onCopy = onCopy
    }

    private func handleCopy() {
        guard !disabled else { return }
        #if canImport(UIKit)
        UIPasteboard.general.string = value
        #elseif canImport(AppKit)
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(value, forType: .string)
        #endif
        copied = true
        onCopy?(value)
        let delayNs = UInt64(max(0, copiedDuration)) * 1_000_000
        Task { @MainActor in
            try? await Task.sleep(nanoseconds: delayNs)
            copied = false
        }
    }

    public var body: some View {
        let resolvedVariant = variant ?? defaults.copyButton.variant ?? .secondary
        let resolvedSize = size ?? defaults.copyButton.size ?? .md

        AcmeButton(
            copied ? (copiedLabel ?? labels.copied) : (label ?? labels.copy),
            variant: resolvedVariant == .ghost ? .ghost : .secondary,
            size: resolvedSize == .sm ? .sm : .md,
            disabled: disabled,
            iconStart: copied ? .check : .copy,
            action: handleCopy
        )
    }
}
