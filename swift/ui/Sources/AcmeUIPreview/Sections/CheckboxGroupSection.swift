import AcmeUI
import SwiftUI

public struct CheckboxGroupSection: View {
    @State private var values: [String] = ["email"]
    public init() {}
    public var body: some View {
        PreviewSection("CheckboxGroup") {
            let options = [
                CheckboxOption(value: "email", label: "Email", description: "Weekly summary"),
                CheckboxOption(value: "sms", label: "SMS"),
                CheckboxOption(value: "push", label: "Push", disabled: true),
            ]
            AcmeCheckboxGroup(
                label: "Updates", options: options, values: $values,
                description: "Choose your channels.")
            AcmeCheckboxGroup(
                label: "Required choices", options: options, values: .constant([]),
                error: "Choose at least one channel.")
            AcmeCheckboxGroup(
                label: "Managed choices", options: options, values: .constant(["email"]),
                disabled: true)
        }
    }
}
