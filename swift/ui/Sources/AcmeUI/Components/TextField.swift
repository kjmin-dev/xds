import SwiftUI
import UIKit

/// Input traits forwarded directly to the underlying `UITextField` / `UITextView`.
public struct TextInputTraits: Sendable, Equatable {
    public var keyboardType: UIKeyboardType
    public var textContentType: UITextContentType?
    public var autocapitalization: UITextAutocapitalizationType
    public var autocorrection: UITextAutocorrectionType
    public var returnKeyType: UIReturnKeyType
    public var isSecure: Bool

    public init(
        keyboardType: UIKeyboardType = .default,
        textContentType: UITextContentType? = nil,
        autocapitalization: UITextAutocapitalizationType = .sentences,
        autocorrection: UITextAutocorrectionType = .default,
        returnKeyType: UIReturnKeyType = .default,
        isSecure: Bool = false
    ) {
        self.keyboardType = keyboardType
        self.textContentType = textContentType
        self.autocapitalization = autocapitalization
        self.autocorrection = autocorrection
        self.returnKeyType = returnKeyType
        self.isSecure = isSecure
    }
}

/// UIKit-backed single-line `UITextField` giving full control over `readOnly`, `maxLength`,
/// secure entry, focus, and `UITextInputTraits`.
struct NativeSingleLineField: UIViewRepresentable {
    @Binding var text: String
    let placeholder: String?
    let disabled: Bool
    let readOnly: Bool
    let maxLength: Int?
    let traits: TextInputTraits
    let font: UIFont
    let textColor: UIColor
    let placeholderColor: UIColor
    let tintColor: UIColor
    let autoFocus: Bool
    let onFocusChange: (Bool) -> Void
    let onSubmit: (() -> Void)?

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIView(context: Context) -> UITextField {
        let field = UITextField(frame: .zero)
        field.delegate = context.coordinator
        field.addTarget(
            context.coordinator,
            action: #selector(Coordinator.textDidChange(_:)),
            for: .editingChanged
        )
        field.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        field.setContentHuggingPriority(.defaultHigh, for: .vertical)
        applyConfiguration(to: field)
        if autoFocus && !disabled && !readOnly {
            DispatchQueue.main.async {
                field.becomeFirstResponder()
            }
        }
        return field
    }

    func updateUIView(_ uiView: UITextField, context: Context) {
        context.coordinator.parent = self
        if uiView.text != text {
            uiView.text = text
        }
        applyConfiguration(to: uiView)
    }

    private func applyConfiguration(to field: UITextField) {
        field.isEnabled = !disabled
        field.font = font
        field.textColor = textColor
        field.tintColor = tintColor
        field.keyboardType = traits.keyboardType
        field.textContentType = traits.textContentType
        field.autocapitalizationType = traits.autocapitalization
        field.autocorrectionType = traits.autocorrection
        field.returnKeyType = traits.returnKeyType
        if field.isSecureTextEntry != traits.isSecure {
            field.isSecureTextEntry = traits.isSecure
        }
        if let placeholder {
            field.attributedPlaceholder = NSAttributedString(
                string: placeholder,
                attributes: [.foregroundColor: placeholderColor, .font: font]
            )
        } else {
            field.attributedPlaceholder = nil
        }
    }

    @MainActor
    final class Coordinator: NSObject, UITextFieldDelegate {
        var parent: NativeSingleLineField

        init(_ parent: NativeSingleLineField) {
            self.parent = parent
        }

        @objc func textDidChange(_ sender: UITextField) {
            var value = sender.text ?? ""
            if let max = parent.maxLength, value.count > max {
                value = String(value.prefix(max))
                sender.text = value
            }
            if parent.text != value {
                parent.text = value
            }
            let accepted = parent.text
            if sender.text != accepted {
                let offset = sender.selectedTextRange.map {
                    sender.offset(from: sender.beginningOfDocument, to: $0.start)
                }
                sender.text = accepted
                if let offset {
                    let delta = accepted.utf16.count - value.utf16.count
                    let clamped = min(max(0, offset + delta), accepted.utf16.count)
                    if let position = sender.position(
                        from: sender.beginningOfDocument, offset: clamped)
                    {
                        sender.selectedTextRange = sender.textRange(from: position, to: position)
                    }
                }
            }
        }

        func textFieldDidBeginEditing(_ textField: UITextField) {
            parent.onFocusChange(true)
        }

        func textFieldDidEndEditing(_ textField: UITextField) {
            parent.onFocusChange(false)
        }

        func textField(
            _ textField: UITextField,
            shouldChangeCharactersIn range: NSRange,
            replacementString string: String
        ) -> Bool {
            if parent.readOnly { return false }
            guard let max = parent.maxLength, let current = textField.text,
                let swiftRange = Range(range, in: current)
            else { return true }
            let next = current.replacingCharacters(in: swiftRange, with: string)
            return next.count <= max
        }

        func textFieldShouldReturn(_ textField: UITextField) -> Bool {
            parent.onSubmit?()
            textField.resignFirstResponder()
            return true
        }
    }
}

/// UIKit-backed multiline `UITextView` supporting `readOnly`, `maxLength`, and exact font metrics.
struct NativeMultilineField: UIViewRepresentable {
    @Binding var text: String
    let disabled: Bool
    let readOnly: Bool
    let maxLength: Int?
    let traits: TextInputTraits
    let font: UIFont
    let textColor: UIColor
    let tintColor: UIColor
    let onFocusChange: (Bool) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIView(context: Context) -> UITextView {
        let view = UITextView(frame: .zero)
        view.delegate = context.coordinator
        view.backgroundColor = .clear
        view.textContainerInset = .zero
        view.textContainer.lineFragmentPadding = 0
        applyConfiguration(to: view)
        return view
    }

    func updateUIView(_ uiView: UITextView, context: Context) {
        context.coordinator.parent = self
        if uiView.text != text {
            uiView.text = text
        }
        applyConfiguration(to: uiView)
    }

    private func applyConfiguration(to view: UITextView) {
        view.isEditable = !disabled && !readOnly
        view.isSelectable = !disabled
        view.font = font
        view.textColor = textColor
        view.tintColor = tintColor
        view.keyboardType = traits.keyboardType
        view.textContentType = traits.textContentType
        view.autocapitalizationType = traits.autocapitalization
        view.autocorrectionType = traits.autocorrection
        view.returnKeyType = traits.returnKeyType
    }

    @MainActor
    final class Coordinator: NSObject, UITextViewDelegate {
        var parent: NativeMultilineField

        init(_ parent: NativeMultilineField) {
            self.parent = parent
        }

        func textViewDidBeginEditing(_ textView: UITextView) {
            parent.onFocusChange(true)
        }

        func textViewDidEndEditing(_ textView: UITextView) {
            parent.onFocusChange(false)
        }

        func textViewDidChange(_ textView: UITextView) {
            var value = textView.text ?? ""
            if let max = parent.maxLength, value.count > max {
                value = String(value.prefix(max))
                textView.text = value
            }
            if parent.text != value {
                parent.text = value
            }
        }

        func textView(
            _ textView: UITextView,
            shouldChangeTextIn range: NSRange,
            replacementText text: String
        ) -> Bool {
            if parent.readOnly { return false }
            guard let max = parent.maxLength, let current = textView.text,
                let swiftRange = Range(range, in: current)
            else { return true }
            let next = current.replacingCharacters(in: swiftRange, with: text)
            return next.count <= max
        }
    }
}

/// Text input field backed by UIKit (`UITextField` / `UITextView`) inside xds token chrome.
public struct AcmeTextField<Leading: View, Trailing: View>: View {
    private let label: String?
    @Binding private var value: String
    private let placeholder: String?
    private let description: String?
    private let error: String?
    private let disabled: Bool
    private let readOnly: Bool
    private let multiline: Bool
    private let rows: Int
    private let maxLength: Int?
    private let secure: Bool
    private let traits: TextInputTraits
    private let onSubmit: (() -> Void)?
    private let leading: Leading?
    private let trailing: Trailing?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.legibilityWeight) private var legibilityWeight
    @State private var isFocused = false

    public init(
        label: String? = nil,
        value: Binding<String>,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        disabled: Bool = false,
        readOnly: Bool = false,
        multiline: Bool = false,
        rows: Int = 3,
        maxLength: Int? = nil,
        secure: Bool = false,
        traits: TextInputTraits = TextInputTraits(),
        onSubmit: (() -> Void)? = nil,
        @ViewBuilder leading: () -> Leading,
        @ViewBuilder trailing: () -> Trailing
    ) {
        self.label = label
        self._value = value
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.disabled = disabled
        self.readOnly = readOnly
        self.multiline = multiline
        self.rows = max(2, rows)
        self.maxLength = maxLength
        self.secure = secure
        self.traits = traits
        self.onSubmit = onSubmit
        self.leading = leading()
        self.trailing = trailing()
    }

    public var body: some View {
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let invalid = error != nil
        let borderColor: Color = invalid
            ? c.fieldBorderInvalid
            : (isFocused ? c.fieldBorderFocus : c.fieldBorder)
        let borderWidth: CGFloat = (invalid || isFocused)
            ? theme.border.widthThick
            : theme.border.widthThin
        let background = inactive ? c.backgroundDisabled : c.fieldBackground
        let textColor = inactive ? c.textDisabled : c.fieldText
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let uiFont = theme.resolvedUIFont(
            theme.typography.body,
            dynamicTypeSize: dynamicTypeSize,
            boldText: legibilityWeight == .bold
        )
        let effectiveTraits = TextInputTraits(
            keyboardType: traits.keyboardType,
            textContentType: traits.textContentType,
            autocapitalization: traits.autocapitalization,
            autocorrection: traits.autocorrection,
            returnKeyType: traits.returnKeyType,
            isSecure: traits.isSecure || secure
        )

        VStack(alignment: .leading, spacing: theme.space.s1_5) {
            if let label {
                AcmeText(
                    label,
                    variant: .label,
                    tone: .inherit,
                    color: inactive ? c.textDisabled : c.textPrimary
                )
            }

            HStack(alignment: multiline ? .top : .center, spacing: theme.space.s2) {
                if let leading {
                    leading
                }

                if multiline {
                    ZStack(alignment: .topLeading) {
                        if value.isEmpty, let placeholder {
                            AcmeText(
                                placeholder,
                                variant: .body,
                                tone: .inherit,
                                color: c.fieldPlaceholder
                            )
                            .allowsHitTesting(false)
                        }
                        NativeMultilineField(
                            text: $value,
                            disabled: inactive,
                            readOnly: readOnly,
                            maxLength: maxLength,
                            traits: traits,
                            font: uiFont,
                            textColor: UIColor(textColor),
                            tintColor: UIColor(c.accentDefault),
                            onFocusChange: { isFocused = $0 }
                        )
                    }
                    .frame(minHeight: theme.typography.body.lineHeight * CGFloat(rows))
                } else {
                    NativeSingleLineField(
                        text: $value,
                        placeholder: placeholder,
                        disabled: inactive,
                        readOnly: readOnly,
                        maxLength: maxLength,
                        traits: effectiveTraits,
                        font: uiFont,
                        textColor: UIColor(textColor),
                        placeholderColor: UIColor(c.fieldPlaceholder),
                        tintColor: UIColor(c.accentDefault),
                        autoFocus: false,
                        onFocusChange: { isFocused = $0 },
                        onSubmit: onSubmit
                    )
                    .frame(minHeight: theme.sizes.controlMd - theme.space.s4)
                }

                if let trailing {
                    trailing
                }
            }
            .padding(.horizontal, theme.space.s3)
            .padding(.vertical, multiline ? theme.space.s2_5 : theme.space.s2)
            .frame(minHeight: theme.sizes.controlMd)
            .background(shape.fill(background))
            .overlay(shape.strokeBorder(borderColor, lineWidth: borderWidth))

            if let error {
                AcmeText(error, variant: .footnote, tone: .danger)
            } else if description != nil || maxLength != nil {
                HStack {
                    if let description {
                        AcmeText(description, variant: .footnote, tone: .secondary)
                    }
                    Spacer(minLength: 0)
                    if let maxLength {
                        AcmeText(
                            "\(value.count)/\(maxLength)",
                            variant: .footnote,
                            tone: .secondary
                        )
                    }
                }
            }
        }
    }
}

public extension AcmeTextField where Leading == EmptyView, Trailing == EmptyView {
    init(
        label: String? = nil,
        value: Binding<String>,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        disabled: Bool = false,
        readOnly: Bool = false,
        multiline: Bool = false,
        rows: Int = 3,
        maxLength: Int? = nil,
        secure: Bool = false,
        traits: TextInputTraits = TextInputTraits(),
        onSubmit: (() -> Void)? = nil
    ) {
        self.label = label
        self._value = value
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.disabled = disabled
        self.readOnly = readOnly
        self.multiline = multiline
        self.rows = max(2, rows)
        self.maxLength = maxLength
        self.secure = secure
        self.traits = traits
        self.onSubmit = onSubmit
        self.leading = nil
        self.trailing = nil
    }
}
