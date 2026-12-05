import SwiftUI

public struct AcmeRating: View {
  private let label: String
  private let value: Binding<Double>?
  private let count: Int
  private let allowHalf: Bool
  private let size: ControlSize?
  private let readOnly: Bool
  private let disabled: Bool
  @State private var own = 0.0
  @Environment(\.acmeTheme) private var theme
  @Environment(\.acmeDefaults) private var defaults
  @Environment(\.layoutDirection) private var direction

  public init(
    label: String, value: Binding<Double>? = nil, max: Int = 5, allowHalf: Bool = false,
    size: ControlSize? = nil, readOnly: Bool = false, disabled: Bool = false
  ) {
    self.label = label
    self.value = value
    self.count = Swift.max(1, max)
    self.allowHalf = allowHalf
    self.size = size
    self.readOnly = readOnly
    self.disabled = disabled
  }
  private var step: Double { allowHalf ? 0.5 : 1 }
  private func normalized(_ n: Double) -> Double {
    (min(Double(count), max(0, n.isFinite ? n : 0)) / step).rounded() * step
  }
  private var current: Double { normalized(value?.wrappedValue ?? own) }
  private func choose(_ n: Double) {
    guard !disabled && !readOnly else { return }
    if let value { value.wrappedValue = normalized(n) } else { own = normalized(n) }
  }
  public var body: some View {
    let s = size ?? defaults.rating.size ?? .md
    let iconSize: IconSize = s == .sm ? .sm : (s == .lg ? .lg : .md)
    let c = theme.colors
    VStack(alignment: .leading, spacing: theme.space.s1) {
      AcmeText(label, variant: .label)
      HStack(spacing: 0) {
        ForEach(0..<count, id: \.self) { i in
          let full = current >= Double(i + 1)
          let half = current == Double(i) + 0.5
          ZStack {
            AcmeIcon(
              .star, size: iconSize,
              color: disabled ? c.ratingDisabled : (full ? c.ratingFilled : c.ratingEmpty),
              filled: full)
            if half {
              AcmeIcon(
                .starHalf, size: iconSize, color: disabled ? c.ratingDisabled : c.ratingFilled,
                filled: true, directional: true)
            }
          }
          .frame(width: theme.sizes.targetMin, height: theme.sizes.targetMin)
          .contentShape(Rectangle())
          .onTapGesture(coordinateSpace: .local) { point in
            let leading = (point.x < theme.sizes.targetMin / 2) != (direction == .rightToLeft)
            choose(Double(i) + (allowHalf && leading ? 0.5 : 1))
          }
        }
      }
      .accessibilityElement(children: .ignore)
      .accessibilityLabel(label)
      .accessibilityValue("\(current.formatted()) / \(count)")
      .accessibilityAdjustableAction { change in
        switch change {
        case .increment: choose(current + step)
        case .decrement: choose(current - step)
        @unknown default: break
        }
      }
      .disabled(disabled || readOnly)
    }
  }
}
