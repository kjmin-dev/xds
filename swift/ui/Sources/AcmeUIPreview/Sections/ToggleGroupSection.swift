import AcmeUI
import SwiftUI

public struct ToggleGroupSection: View {
    @Environment(\.acmeTheme) private var theme
    @State private var viewMode: [String] = ["grid"]
    @State private var filters: [String] = ["starred", "pinned"]
    @State private var sizeDemo: [String] = ["md"]

    public init() {}

    public var body: some View {
        PreviewSection("ToggleGroup", description: "Single and multi-select toggle button groups.") {
            VStack(alignment: .leading, spacing: theme.space.s3) {
                AcmeToggleGroup(
                    label: "View layout",
                    options: [
                        ToggleGroupOption(value: "list", label: "List", icon: .list, iconOnly: true),
                        ToggleGroupOption(value: "grid", label: "Grid", icon: .layoutGrid, iconOnly: true),
                        ToggleGroupOption(value: "chart", label: "Chart", icon: .chartColumn, iconOnly: true),
                    ],
                    values: $viewMode,
                    multiple: false
                )

                AcmeToggleGroup(
                    label: "Flags",
                    options: [
                        ToggleGroupOption(value: "starred", label: "Starred", icon: .star),
                        ToggleGroupOption(value: "pinned", label: "Pinned", icon: .pin),
                        ToggleGroupOption(value: "muted", label: "Muted", icon: .bellOff, disabled: true),
                    ],
                    values: $filters,
                    multiple: true
                )

                AcmeToggleGroup(
                    label: "Small group",
                    options: [
                        ToggleGroupOption(value: "sm", label: "Small"),
                        ToggleGroupOption(value: "md", label: "Medium"),
                        ToggleGroupOption(value: "lg", label: "Large"),
                    ],
                    values: $sizeDemo,
                    size: .sm
                )

                AcmeToggleGroup(
                    label: "Disabled group",
                    options: [
                        ToggleGroupOption(value: "a", label: "Alpha"),
                        ToggleGroupOption(value: "b", label: "Beta"),
                    ],
                    values: .constant(["a"]),
                    disabled: true
                )
            }
        }
    }
}
