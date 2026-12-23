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
    /// Counts the copies, so that each one starts the time it is shown for over.
    @State private var copies = 0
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
        copies += 1
        onCopy?(value)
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
        .task(id: copies) {
            guard copied else { return }
            do {
                try await Task.sleep(for: .milliseconds(max(0, copiedDuration)))
                copied = false
            } catch {
                // Another copy took over, or the button is gone.
            }
        }
    }
}
