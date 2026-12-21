import SwiftUI

public struct AcmePromptOption: Sendable, Equatable, Hashable, Identifiable {
    public let value: String
    public let label: String

    public var id: String { value }

    public init(value: String, label: String) {
        self.value = value
        self.label = label
    }
}

public struct AcmePromptAttachment: Sendable, Equatable, Hashable, Identifiable {
    public let id: String
    public let label: String

    public init(id: String, label: String) {
        self.id = id
        self.label = label
    }
}

/// Transport-agnostic chat composer supporting multiline input, attachments, model selection, and submit/stop toggle.
public struct AcmePromptInput: View {
    private let label: String
    @Binding private var value: String
    private let placeholder: String?
    private let disabled: Bool
    private let streaming: Bool
    private let models: [AcmePromptOption]
    private let model: String?
    private let attachments: [AcmePromptAttachment]
    private let submitLabel: String?
    private let stopLabel: String?
    private let attachLabel: String?
    private let onSubmit: ((String) -> Void)?
    private let onStop: (() -> Void)?
    private let onModelChange: ((String) -> Void)?
    private let onAttach: (() -> Void)?
    private let onRemoveAttachment: ((String) -> Void)?
    private let onTrigger: ((String, String) -> Void)?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
    @Environment(\.isEnabled) private var isEnabled

    public init(
        label: String,
        value: Binding<String>,
        placeholder: String? = nil,
        disabled: Bool = false,
        streaming: Bool = false,
        models: [AcmePromptOption] = [],
        model: String? = nil,
        attachments: [AcmePromptAttachment] = [],
        submitLabel: String? = nil,
        stopLabel: String? = nil,
        attachLabel: String? = nil,
        onSubmit: ((String) -> Void)? = nil,
        onStop: (() -> Void)? = nil,
        onModelChange: ((String) -> Void)? = nil,
        onAttach: (() -> Void)? = nil,
        onRemoveAttachment: ((String) -> Void)? = nil,
        onTrigger: ((String, String) -> Void)? = nil
    ) {
        self.label = label
        self._value = value
        self.placeholder = placeholder
        self.disabled = disabled
        self.streaming = streaming
        self.models = models
        self.model = model
        self.attachments = attachments
        self.submitLabel = submitLabel
        self.stopLabel = stopLabel
        self.attachLabel = attachLabel
        self.onSubmit = onSubmit
        self.onStop = onStop
        self.onModelChange = onModelChange
        self.onAttach = onAttach
        self.onRemoveAttachment = onRemoveAttachment
        self.onTrigger = onTrigger
    }

    private func detectTrigger(in text: String) {
        guard let onTrigger else { return }
        let lastToken = text.split(whereSeparator: \.isWhitespace).last.map(String.init) ?? ""
        if lastToken.hasPrefix("@") || lastToken.hasPrefix("/") {
            let trigger = String(lastToken.prefix(1))
            let query = String(lastToken.dropFirst())
            onTrigger(trigger, query)
        }
    }

    public var body: some View {
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let selectedModelLabel = models.first(where: { $0.value == model })?.label ?? models.first?.label

        VStack(alignment: .leading, spacing: theme.space.s2) {
            if !attachments.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: theme.space.s1_5) {
                        ForEach(attachments) { item in
                            HStack(spacing: theme.space.s1) {
                                AcmeText(item.label, variant: .footnote, tone: .primary, lineLimit: 1)
                                if let onRemoveAttachment {
                                    SwiftUI.Button {
                                        onRemoveAttachment(item.id)
                                    } label: {
                                        AcmeIcon(.circleX, size: .xs, color: c.textTertiary)
                                    }
                                    .buttonStyle(.plain)
                                    .disabled(inactive)
                                    .accessibilityLabel(labels.formatRemoveItem(item.label))
                                }
                            }
                            .padding(.horizontal, theme.space.s2)
                            .padding(.vertical, theme.space.s1)
                            .background(c.chipBackground)
                            .clipShape(Capsule())
                            .overlay(Capsule().strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
                        }
                    }
                }
            }

            SwiftUI.TextField(placeholder ?? "", text: $value, axis: .vertical)
                .lineLimit(1...5)
                .disabled(inactive)
                .font(.system(size: theme.typography.body.fontSize))
                .foregroundStyle(inactive ? c.textDisabled : c.fieldText)
                .accessibilityLabel(label)
                .onChange(of: value) { _, newValue in
                    detectTrigger(in: newValue)
                }

            HStack(spacing: theme.space.s2) {
                if let onAttach {
                    AcmeIconButton(
                        icon: .paperclip,
                        label: attachLabel ?? labels.attach,
                        variant: .ghost,
                        size: .sm,
                        disabled: inactive,
                        action: onAttach
                    )
                }

                if !models.isEmpty, let onModelChange {
                    SwiftUI.Menu {
                        ForEach(models) { option in
                            SwiftUI.Button(option.label) {
                                onModelChange(option.value)
                            }
                        }
                    } label: {
                        HStack(spacing: theme.space.s1) {
                            AcmeText(selectedModelLabel ?? "", variant: .footnote, tone: .secondary)
                            AcmeIcon(.chevronDown, size: .xs, color: c.textTertiary)
                        }
                        .padding(.horizontal, theme.space.s2)
                        .padding(.vertical, theme.space.s1)
                        .background(c.backgroundBase)
                        .clipShape(Capsule())
                        .overlay(Capsule().strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
                    }
                    .disabled(inactive)
                }

                Spacer(minLength: 0)

                if streaming {
                    AcmeButton(
                        stopLabel ?? labels.stop,
                        variant: .danger,
                        size: .sm,
                        disabled: inactive,
                        iconStart: .square
                    ) {
                        onStop?()
                    }
                } else {
                    AcmeButton(
                        submitLabel ?? labels.send,
                        variant: .primary,
                        size: .sm,
                        disabled: inactive || value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                        iconStart: .send
                    ) {
                        onSubmit?(value)
                    }
                }
            }
        }
        .padding(theme.space.s3)
        .background(inactive ? c.backgroundDisabled : c.fieldBackground)
        .clipShape(shape)
        .overlay(shape.strokeBorder(c.fieldBorder, lineWidth: theme.border.widthThin))
    }
}
