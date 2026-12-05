import AcmeUI
import SwiftUI

public struct ControlsSection: View {
    @Environment(\.acmeTheme) private var theme
    @State private var checked = true
    @State private var unchecked = false
    @State private var mixed = false
    @State private var switchOn = true
    @State private var switchOff = false
    @State private var radio = "standard"
    @State private var segment = "day"
    @State private var sliderValue: Double = 60
    @State private var priceRange: ClosedRange<Double> = 20...75
    @State private var activeChip = "all"

    public init() {}

    public var body: some View {
        PreviewSection("Controls", description: "Selection controls, chips, segments, and slider.") {
            VStack(alignment: .leading, spacing: theme.space.s3) {
                AcmeCheckbox("Receive updates", checked: $checked)
                AcmeCheckbox("Optional digest", checked: $unchecked)
                AcmeCheckbox("Select all items", checked: $mixed, indeterminate: true)
                AcmeCheckbox("Disabled option", checked: .constant(true), disabled: true)

                AcmeDivider()

                AcmeSwitch("Notifications", checked: $switchOn)
                AcmeSwitch("Offline mode", checked: $switchOff)
                AcmeSwitch("Locked setting", checked: .constant(true), disabled: true)

                AcmeDivider()

                AcmeRadioGroup(
                    label: "Delivery speed",
                    options: [
                        RadioOption(value: "standard", label: "Standard", description: "3–5 business days"),
                        RadioOption(value: "express", label: "Express", description: "Next business day"),
                        RadioOption(value: "disabled", label: "Unavailable", disabled: true),
                    ],
                    value: $radio
                )

                AcmeDivider()

                AcmeSegmentedControl(
                    options: [
                        SegmentedOption(value: "day", label: "Day"),
                        SegmentedOption(value: "week", label: "Week"),
                        SegmentedOption(value: "month", label: "Month"),
                    ],
                    value: $segment,
                    fullWidth: true
                )

                AcmeChipBar(label: "Categories") {
                    AcmeChip("All", iconStart: .sparkles, selected: activeChip == "all") {
                        activeChip = "all"
                    }
                    AcmeChip("Design", selected: activeChip == "design") {
                        activeChip = "design"
                    }
                    AcmeChip("iOS", selected: activeChip == "ios") {
                        activeChip = "ios"
                    }
                    AcmeChip("Disabled", disabled: true) {}
                }

                AcmeSlider(label: "Volume", value: $sliderValue, min: 0, max: 100, step: 5, showValue: true)
                AcmeSlider(label: "Price range", values: $priceRange, min: 0, max: 100, step: 5, showValue: true)
            }
        }
    }
}
