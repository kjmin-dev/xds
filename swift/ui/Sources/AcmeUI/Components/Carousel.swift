import SwiftUI
import UIKit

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
/// Each neighbor is a separate controller, even when a two-slide loop puts the same slide
/// on both sides. UIKit owns the interactive transition and reports its settled destination.
private struct SlidePager: UIViewControllerRepresentable {
  let items: [CarouselItem]
  let index: Int
  let loop: Bool
  let reduced: Bool
  // A controlled owner can keep its old index after a swipe. Refresh the native
  // controller in that case too, so it returns to the accepted page.
  let revision: Int
  let minimumHeight: CGFloat
  let change: (Int) -> Void

  final class Page: UIHostingController<AnyView> {
    let slideID: String
    /// A slide is a group named by its label, which a screen reader says on the way into it.
    static func slide(_ item: CarouselItem, environment: EnvironmentValues) -> AnyView {
      AnyView(
        item.content
          .accessibilityElement(children: .contain)
          .accessibilityLabel(item.label)
          .environment(\.self, environment))
    }
    init(_ item: CarouselItem, environment: EnvironmentValues) {
      slideID = item.id
      super.init(rootView: Self.slide(item, environment: environment))
      safeAreaRegions = []
      view.backgroundColor = .clear
    }
    @MainActor required dynamic init?(coder: NSCoder) { return nil }
  }

  @MainActor
  final class Coordinator: NSObject, UIPageViewControllerDataSource, UIPageViewControllerDelegate {
    var owner: SlidePager
    var environment: EnvironmentValues
    private var animating = false
    private var gestureOrigin: String?

    init(owner: SlidePager, environment: EnvironmentValues) {
      self.owner = owner
      self.environment = environment
    }

    func sync(_ controller: UIPageViewController) {
      guard !animating, gestureOrigin == nil, owner.items.indices.contains(owner.index) else {
        return
      }
      let item = owner.items[owner.index]
      let displayed = controller.viewControllers?.first as? Page
      if displayed?.slideID == item.id {
        displayed?.rootView = Page.slide(item, environment: environment)
        return
      }
      let old = owner.items.firstIndex { $0.id == displayed?.slideID } ?? owner.index
      var forward = owner.index >= old
      if owner.loop && abs(owner.index - old) > 1 {
        if old == 0 && owner.index == owner.items.count - 1 { forward = false }
        if owner.index == 0 && old == owner.items.count - 1 { forward = true }
      }
      if environment.layoutDirection == .rightToLeft { forward.toggle() }
      animating = true
      controller.setViewControllers(
        [Page(item, environment: environment)], direction: forward ? .forward : .reverse,
        animated: displayed != nil && !owner.reduced && controller.view.window != nil
      ) { [weak self, weak controller] _ in
        guard let self, let controller else { return }
        self.animating = false
        if self.owner.items.indices.contains(self.owner.index)
          && self.owner.items[self.owner.index].id != item.id
        {
          self.sync(controller)
        }
      }
    }

    private func neighbor(_ view: UIViewController, by delta: Int) -> UIViewController? {
      guard owner.items.count > 1, let page = view as? Page,
        let i = owner.items.firstIndex(where: { $0.id == page.slideID })
      else { return nil }
      let next = i + (environment.layoutDirection == .rightToLeft ? -delta : delta)
      if !owner.loop && !owner.items.indices.contains(next) { return nil }
      return Page(
        owner.items[(next + owner.items.count) % owner.items.count], environment: environment)
    }
    func pageViewController(
      _ pageViewController: UIPageViewController,
      viewControllerBefore viewController: UIViewController
    ) -> UIViewController? {
      neighbor(viewController, by: -1)
    }
    func pageViewController(
      _ pageViewController: UIPageViewController,
      viewControllerAfter viewController: UIViewController
    ) -> UIViewController? {
      neighbor(viewController, by: 1)
    }
    func pageViewController(
      _ pageViewController: UIPageViewController,
      willTransitionTo pendingViewControllers: [UIViewController]
    ) {
      gestureOrigin = (pageViewController.viewControllers?.first as? Page)?.slideID
    }
    func pageViewController(
      _ pageViewController: UIPageViewController, didFinishAnimating finished: Bool,
      previousViewControllers: [UIViewController], transitionCompleted completed: Bool
    ) {
      let origin = gestureOrigin
      gestureOrigin = nil
      guard completed, owner.items.indices.contains(owner.index),
        owner.items[owner.index].id == origin,
        let page = pageViewController.viewControllers?.first as? Page,
        let next = owner.items.firstIndex(where: { $0.id == page.slideID })
      else {
        sync(pageViewController)
        return
      }
      owner.change(next)
    }
  }

  func makeCoordinator() -> Coordinator {
    Coordinator(owner: self, environment: EnvironmentValues())
  }
  func makeUIViewController(context: Context) -> UIPageViewController {
    let pager = UIPageViewController(transitionStyle: .scroll, navigationOrientation: .horizontal)
    pager.view.backgroundColor = .clear
    pager.view.semanticContentAttribute = .forceLeftToRight
    pager.delegate = context.coordinator
    return pager
  }
  func updateUIViewController(_ controller: UIPageViewController, context: Context) {
    context.coordinator.owner = self
    context.coordinator.environment = context.environment
    controller.dataSource = items.count > 1 ? context.coordinator : nil
    context.coordinator.sync(controller)
  }
  func sizeThatFits(
    _ proposal: ProposedViewSize, uiViewController: UIPageViewController, context: Context
  ) -> CGSize? {
    guard let width = proposal.width, width.isFinite,
      let page = uiViewController.viewControllers?.first as? Page
    else { return nil }
    let measure = page.sizeThatFits(in: CGSize(width: width, height: .greatestFiniteMagnitude))
    return CGSize(width: width, height: max(minimumHeight, measure.height))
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
  @State private var revision = 0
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
  }
  private var last: Int { max(0, items.count - 1) }
  private var current: Int { min(last, max(0, index ?? own)) }
  private func choose(_ n: Int) {
    guard !items.isEmpty else { return }
    let next = loop ? (n + items.count) % items.count : min(last, max(0, n))
    guard next != current else { return }
    if index == nil { own = next }
    onIndexChange?(next)
    revision &+= 1
  }
  public var body: some View {
    VStack(spacing: theme.space.s2) {
      if !items.isEmpty {
        SlidePager(
          items: items, index: current, loop: loop, reduced: reduced, revision: revision,
          minimumHeight: theme.sizes.targetMin, change: choose
        )
        .frame(maxWidth: .infinity)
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
