import AcmeUI
import SwiftUI

public struct NumberFieldSection: View {
    @State private var value: Double? = 2
    public init() {}
    public var body: some View {
        PreviewSection("NumberField") {
            AcmeNumberField(
                label: "Quantity", value: $value, min: 0, max: 10, step: 0.5,
                description: "Up to ten, in half steps.")
            AcmeNumberField(
                label: "Adjustment", value: .constant(-1.5), locale: "de-DE",
                error: "Review this adjustment.")
            AcmeNumberField(label: "Locked quantity", value: .constant(3), disabled: true)
        }
    }
}
