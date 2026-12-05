import AcmeUI
import SwiftUI

public struct CarouselSection: View {
  public init() {}
  public var body: some View {
    PreviewSection("Carousel", description: "Reports with paging controls.") {
      AcmeCarousel(
        label: "Reports",
        items: [
          CarouselItem(id: "design", label: "Design") { AcmeText("Design review") },
          CarouselItem(id: "release", label: "Release") { AcmeText("Release notes") },
        ], loop: true)
    }
  }
}
