import SwiftUI

public enum PinInputType: String, CaseIterable, Sendable { case numeric, alphanumeric }

public struct AcmePinInput: View {
    private let label: String
    @Binding private var value: String
    private let length: Int
    private let type: PinInputType
    private let mask: Bool
    private let otp: Bool
    private let description: String?
    private let error: String?
    private let disabled: Bool
    private let onComplete: ((String) -> Void)?

    public init(
        label: String, value: Binding<String>, length: Int = 6, type: PinInputType = .numeric,
        mask: Bool = false, otp: Bool = true, description: String? = nil, error: String? = nil,
        disabled: Bool = false, onComplete: ((String) -> Void)? = nil
    ) {
        precondition((1...32).contains(length))
        self.label = label
        self._value = value
        self.length = length
        self.type = type
        self.mask = mask
        self.otp = otp
        self.description = description
        self.error = error
        self.disabled = disabled
        self.onComplete = onComplete
    }
    private var code: Binding<String> {
        Binding(
            get: { value },
            set: { text in
                let allowed =
                    type == .numeric
                    ? "0123456789"
                    : "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
                let next = String(text.filter { allowed.contains($0) }.prefix(length))
                guard next != value else { return }
                value = next
                if next.count == length { onComplete?(next) }
            })
    }
    public var body: some View {
        EntryField(
            label: label, text: code, description: description, error: error, disabled: disabled,
            traits: TextInputTraits(
                keyboardType: type == .numeric ? .numberPad : .asciiCapable,
                textContentType: otp ? .oneTimeCode : nil, autocapitalization: .none,
                autocorrection: .no, isSecure: mask),
            onCommit: nil, leading: { EmptyView() }, trailing: { EmptyView() })
    }
}
