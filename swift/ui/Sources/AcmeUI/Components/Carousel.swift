import SwiftUI

public struct CarouselItem: Identifiable {
  public let id: String
  public let label: String
  public let content: AnyView
  public init<Content: View>(id: String, label: String, @ViewBuilder content: () -> Content) {
    self.id = id
    self.label = label
    self.content = AnyView(content())
  }
}
public struct AcmeCarousel: View {
  private let label: String
  private let items: [CarouselItem]
  private let index: Int?
  private let loop: Bool
  private let showControls: Bool
  private let showIndicators: Bool
  private let onIndexChange: ((Int) -> Void)?
  @State private var own = 0
  @State private var position: Int?
  @State private var requestedPosition: Int?
  @Environment(\.acmeTheme) private var theme
  @Environment(\.acmeLabels) private var labels
  @Environment(\.accessibilityReduceMotion) private var reduced
  @Environment(\.layoutDirection) private var direction
  public init(
    label: String, items: [CarouselItem], index: Int? = nil, loop: Bool = false,
    showControls: Bool = true, showIndicators: Bool = true, onIndexChange: ((Int) -> Void)? = nil
  ) {
    self.label = label
    self.items = items
    self.index = index
    self.loop = loop
    self.showControls = showControls
    self.showIndicators = showIndicators
    self.onIndexChange = onIndexChange
    _position = State(initialValue: items.isEmpty ? nil : min(items.count - 1, max(0, index ?? 0)))
  }
  private var last: Int { max(0, items.count - 1) }
  private var current: Int { min(last, max(0, index ?? own)) }
  private var circular: Bool { loop && items.count > 1 }
  private func align(_ page: Int, animated: Bool) {
    guard position != page else { return }
    requestedPosition = page
    if reduced || !animated {
      position = page
    } else {
      withAnimation(theme.defaultSpring) { position = page }
    }
  }
  private func choose(_ n: Int) {
    guard !items.isEmpty else { return }
    let next = loop ? (n + items.count) % items.count : min(last, max(0, n))
    guard next != current else { return }
    if index == nil { own = next }
    onIndexChange?(next)
  }
  public var body: some View {
    VStack(spacing: theme.space.s2) {
      ScrollView(.horizontal) {
        HStack(spacing: 0) {
          if circular, let lastItem = items.last {
            lastItem.content.containerRelativeFrame(.horizontal).id(-1).accessibilityHidden(true)
          }
          ForEach(Array(items.enumerated()), id: \.element.id) { i, item in
            item.content.containerRelativeFrame(.horizontal).id(i)
          }
          if circular, let firstItem = items.first {
            firstItem.content.containerRelativeFrame(.horizontal).id(items.count)
              .accessibilityHidden(true)
          }
        }.scrollTargetLayout()
      }
      .scrollIndicators(.hidden)
      .scrollTargetBehavior(.paging)
      .scrollPosition(id: $position)
      .onChange(of: current, initial: true) { _, n in
        align(n, animated: true)
      }
      .onChange(of: position) { _, n in
        guard let n, !items.isEmpty else { return }
        if requestedPosition == n {
          requestedPosition = nil
          return
        }
        requestedPosition = nil
        let destination = circular ? (n + items.count) % items.count : min(last, max(0, n))
        choose(destination)
        if index != nil || n != destination {
          align(index == nil ? destination : current, animated: false)
        }
      }
      if showControls {
        HStack {
          AcmeIconButton(
            icon: direction == .rightToLeft ? .chevronRight : .chevronLeft,
            label: labels.previousSlide, variant: .ghost, size: .sm,
            disabled: items.count < 2 || (!loop && current == 0)
          ) { choose(current - 1) }
          AcmeIconButton(
            icon: direction == .rightToLeft ? .chevronLeft : .chevronRight, label: labels.nextSlide,
            variant: .ghost, size: .sm, disabled: items.count < 2 || (!loop && current == last)
          ) { choose(current + 1) }
        }
      }
      if showIndicators {
        HStack(spacing: 0) {
          ForEach(Array(items.enumerated()), id: \.element.id) { i, item in
            SwiftUI.Button(action: { choose(i) }) {
              Circle().fill(i == current ? theme.colors.carouselActive : Color.clear)
                .overlay(
                  Circle().stroke(theme.colors.carouselInactive, lineWidth: theme.border.widthThin)
                )
                .frame(width: theme.space.s2, height: theme.space.s2)
                .frame(minWidth: theme.sizes.targetMin, minHeight: theme.sizes.targetMin)
            }.accessibilityLabel(item.label).accessibilityAddTraits(i == current ? .isSelected : [])
          }
        }
      }
    }.accessibilityElement(children: .contain).accessibilityLabel(label)
  }
}
