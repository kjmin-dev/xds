import AcmeUI
import SwiftUI

public struct PinInputSection: View {
    @State private var value = ""
    public init() {}
    public var body: some View {
        PreviewSection("PinInput") {
            AcmePinInput(
                label: "Verification code", value: $value, description: "Enter the six-digit code.")
            AcmePinInput(
                label: "Private code", value: .constant("0123"), length: 4, mask: true, otp: false)
            AcmePinInput(
                label: "Recovery code", value: .constant("A0B1"), length: 4, type: .alphanumeric,
                error: "This code has expired.")
            AcmePinInput(label: "Locked code", value: .constant("123456"), disabled: true)
        }
    }
}
