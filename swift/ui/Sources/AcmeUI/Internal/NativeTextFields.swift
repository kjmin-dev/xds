import SwiftUI
import UIKit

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
        keepKeyboardAway(from: field)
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
        keepKeyboardAway(from: uiView)
    }

    /// A read-only field takes the focus, to select and copy its text, and has nothing to type. A
    /// text field that is not enabled takes neither, and it has no other switch: its keyboard is an
    /// empty view instead.
    private func keepKeyboardAway(from field: UITextField) {
        guard readOnly != (field.inputView != nil) else { return }
        field.inputView = readOnly ? UIView() : nil
        field.reloadInputViews()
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
