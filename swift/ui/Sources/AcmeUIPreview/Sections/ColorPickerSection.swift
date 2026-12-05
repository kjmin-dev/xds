import AcmeUI
import SwiftUI

public struct ColorPickerSection: View {
  @State private var color = "#3366CC"
  public init() {}
  public var body: some View {
    PreviewSection("ColorPicker", description: "Select an opaque sRGB color.") {
      AcmeColorPicker(
        label: "Accent color", value: $color, swatches: ["#3366CC", "#EB6500", "#FFF", "#000"],
        description: "Used for report highlights.")
      AcmeColorPicker(label: "Locked color", value: .constant("#663399"), disabled: true)
    }
  }
}
