import AcmeUI
import SwiftUI

struct ExtendedComponentsSection: View {
    @State private var alertOpen = false
    @State private var scheduleAt = "2026-03-10T09:30"
    @State private var slug = "acme-design"
    @State private var digest = true
    @State private var tags = ["design-systems", "swiftui"]
    @Environment(\.acmeTheme) private var theme

    var body: some View {
        PreviewSection("Extended Components") {
            VStack(alignment: .leading, spacing: theme.space.s4) {
                AcmeButton("Delete workspace", variant: .danger) {
                    alertOpen = true
                }
                AcmeAlertDialog(
                    open: alertOpen,
                    title: "Delete workspace?",
                    description: "This removes all projects and cannot be undone.",
                    tone: .danger,
                    confirmLabel: "Delete",
                    onConfirm: { alertOpen = false },
                    onCancel: { alertOpen = false },
                    onOpenChange: { alertOpen = $0 }
                )
                AcmeCollapsible(title: "Release notes", defaultOpen: true) {
                    AcmeText("Includes density tokens, reduced motion, and new components.")
                }
                AcmeCopyButton(value: "xds doctor", label: "Copy command")
                AcmeCodeBlock(
                    code: "xds doctor\nmise run check:swift",
                    language: "sh",
                    title: "Install",
                    showLineNumbers: true
                )
                AcmeCodeBlock(
                    code: "// What the cart comes to.\nfunction total(prices: number[]) {\n  if (prices.length === 0) return \"0.00\";\n  return sum(prices).toFixed(2);\n}",
                    language: "ts",
                    title: "total.ts"
                )
                AcmeDateTimePicker(
                    label: "Publish window",
                    value: scheduleAt,
                    description: "Scheduled in your local time zone.",
                    clearable: true,
                    onValueChange: { scheduleAt = $0 },
                    onClear: { scheduleAt = "" }
                )
                AcmeFormField(
                    label: "Workspace slug",
                    description: "Lowercase letters and hyphens only.",
                    required: true
                ) {
                    AcmeTextField(label: "Slug", value: $slug)
                }
                AcmeFieldset(
                    legend: "Notification defaults",
                    description: "Choose how release updates reach your team."
                ) {
                    AcmeCheckbox("Email digest", checked: $digest)
                }
                AcmeTagInput(
                    label: "Reviewers",
                    values: tags,
                    suggestions: ["design-systems", "accessibility", "ios", "android"],
                    placeholder: "Add a tag...",
                    onValuesChange: { tags = $0 }
                )
            }
        }
    }
}
