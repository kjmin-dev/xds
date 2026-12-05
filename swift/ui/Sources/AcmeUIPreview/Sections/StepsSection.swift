import AcmeUI
import SwiftUI

public struct StepsSection: View {
    @State private var value: String? = "delivery"
    public init() {}
    public var body: some View {
        PreviewSection("Steps") {
            let items = [
                StepItem(value: "account", label: "Account", completed: true),
                StepItem(value: "delivery", label: "Delivery", description: "Choose an address"),
                StepItem(value: "payment", label: "Payment", error: "Payment required"),
                StepItem(value: "review", label: "Review", disabled: true),
            ]
            AcmeSteps(
                label: "Checkout", steps: items, value: value, layout: .horizontal,
                onChange: { value = $0 })
            AcmeSteps(
                label: "Vertical checkout", steps: items, value: value, layout: .vertical,
                onChange: { value = $0 })
            AcmeSteps(
                label: "Completed flow",
                steps: [StepItem(value: "done", label: "Finished", completed: true)], value: nil)
        }
    }
}
