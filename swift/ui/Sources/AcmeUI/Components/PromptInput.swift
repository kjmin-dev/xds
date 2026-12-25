import SwiftUI
import UIKit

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
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.legibilityWeight) private var legibilityWeight
    @State private var isFocused = false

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

    private var canSubmit: Bool {
        !disabled && isEnabled && !streaming
            && !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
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

            ZStack(alignment: .topLeading) {
                if value.isEmpty, let placeholder {
                    AcmeText.styled(placeholder, variant: .body, tone: .inherit, color: c.fieldPlaceholder)
                        .allowsHitTesting(false)
                        .accessibilityHidden(true)
                }
                PromptField(
                    text: $value,
                    label: label,
                    hint: placeholder,
                    disabled: inactive,
                    font: theme.resolvedUIFont(
                        theme.typography.body,
                        dynamicTypeSize: dynamicTypeSize,
                        boldText: legibilityWeight == .bold
                    ),
                    textColor: UIColor(inactive ? c.textDisabled : c.fieldText),
                    tintColor: UIColor(c.accentDefault),
                    onFocusChange: { isFocused = $0 },
                    // On a touch keyboard Return starts a line, and the button submits.
                    onReturn: theme.input == .pointer
                        ? { if canSubmit { onSubmit?(value) } }
                        : nil,
                    onTrigger: onTrigger
                )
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
                    .accessibilityLabel(labels.model)
                    .accessibilityValue(selectedModelLabel ?? "")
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
                        disabled: !canSubmit,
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
        .overlay(
            shape.strokeBorder(
                isFocused ? c.fieldBorderFocus : c.fieldBorder,
                lineWidth: isFocused ? theme.border.widthThick : theme.border.widthThin
            )
        )
    }
}

/// A mention or a command being typed: the trigger that starts the word at the caret, and the rest
/// of the word before the caret.
struct PromptTrigger: Equatable {
    let trigger: String
    let query: String

    /// `caret` counts UTF-16 units, as a text view's selection does.
    init?(text: String, caret: Int) {
        let before = (text as NSString).substring(to: max(0, min(caret, text.utf16.count)))
        let word = before[(before.lastIndex(where: \.isWhitespace).map(before.index(after:)) ?? before.startIndex)...]
        guard let first = word.first, first == "@" || first == "/" else { return nil }
        trigger = String(first)
        query = String(word.dropFirst())
    }
}

/// The text of a PromptInput: as tall as its lines, from two to eight, and scrolling past that.
private struct PromptField: UIViewRepresentable {
    static let lines: ClosedRange<CGFloat> = 2...8

    @Binding var text: String
    let label: String
    let hint: String?
    let disabled: Bool
    let font: UIFont
    let textColor: UIColor
    let tintColor: UIColor
    let onFocusChange: (Bool) -> Void
    /// Return on a hardware keyboard, without Shift. Nil starts a line, as on a touch keyboard.
    let onReturn: (() -> Void)?
    let onTrigger: ((String, String) -> Void)?

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIView(context: Context) -> PromptTextView {
        let view = PromptTextView(frame: .zero)
        view.delegate = context.coordinator
        view.backgroundColor = .clear
        view.textContainerInset = .zero
        view.textContainer.lineFragmentPadding = 0
        view.text = text
        configure(view)
        return view
    }

    func updateUIView(_ view: PromptTextView, context: Context) {
        context.coordinator.parent = self
        // What an input method is composing is not in the value yet, and setting the text ends it.
        if view.text != text, view.markedTextRange == nil {
            view.setTextKeepingCaret(text)
        }
        configure(view)
    }

    private func configure(_ view: PromptTextView) {
        view.isEditable = !disabled
        view.isSelectable = !disabled
        if view.font != font { view.font = font }
        view.textColor = textColor
        view.tintColor = tintColor
        view.onReturn = onReturn
        view.accessibilityLabel = label
        view.accessibilityHint = hint
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: PromptTextView, context: Context) -> CGSize? {
        guard let width = proposal.width, width > 0, width.isFinite else { return nil }
        let content = uiView.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude)).height
        let room = Self.lines.lowerBound * font.lineHeight...Self.lines.upperBound * font.lineHeight
        return CGSize(width: width, height: min(max(content, room.lowerBound), room.upperBound).rounded(.up))
    }

    @MainActor
    final class Coordinator: NSObject, UITextViewDelegate {
        var parent: PromptField

        init(_ parent: PromptField) {
            self.parent = parent
        }

        func textViewDidBeginEditing(_ textView: UITextView) {
            parent.onFocusChange(true)
        }

        func textViewDidEndEditing(_ textView: UITextView) {
            parent.onFocusChange(false)
        }

        func textViewDidChange(_ textView: UITextView) {
            let typed = textView.text ?? ""
            let caret = textView.selectedRange
            if parent.text != typed { parent.text = typed }
            guard let onTrigger = parent.onTrigger, caret.length == 0,
                let match = PromptTrigger(text: typed, caret: caret.location)
            else { return }
            onTrigger(match.trigger, match.query)
        }
    }
}

final class PromptTextView: UITextView {
    var onReturn: (() -> Void)?

    override func pressesBegan(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
        let submits = presses.contains { press in
            guard let key = press.key else { return false }
            return key.keyCode == .keyboardReturnOrEnter && !key.modifierFlags.contains(.shift)
        }
        // The Return that ends a composition belongs to the input method.
        if submits, markedTextRange == nil, let onReturn {
            onReturn()
        } else {
            super.pressesBegan(presses, with: event)
        }
    }

    /// Setting the text moves the caret to its end. An app that completes or corrects what is
    /// before the caret leaves what is after it, so the caret stays in front of that.
    func setTextKeepingCaret(_ next: String) {
        let old = (text ?? "") as NSString
        let caret = selectedRange.location + selectedRange.length
        let after = old.substring(from: min(caret, old.length))
        text = next
        let length = next.utf16.count
        let place = next.hasSuffix(after) ? length - after.utf16.count : min(caret, length)
        selectedRange = NSRange(location: place, length: 0)
    }
}
