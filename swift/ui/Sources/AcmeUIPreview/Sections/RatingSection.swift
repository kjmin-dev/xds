import AcmeUI
import SwiftUI

public struct RatingSection: View {
  public init() {}
  public var body: some View {
    PreviewSection("Rating", description: "Star ratings in full and half steps.") {
      AcmeRating(label: "Review", allowHalf: true)
      AcmeRating(
        label: "Average", value: .constant(3.5), allowHalf: true, size: .sm, readOnly: true)
      AcmeRating(label: "Unavailable", value: .constant(2), size: .lg, disabled: true)
    }
  }
}
