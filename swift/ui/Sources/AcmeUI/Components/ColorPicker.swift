import SwiftUI
import UIKit

extension PickerHsv {
  fileprivate var color: Color { Color(hue: h / 360, saturation: s, brightness: v) }
}
private struct PickerArea: View {
  let model: PickerHsv
  let hue: Bool
  let label: String
  let update: (PickerHsv, Bool) -> Void
  @Environment(\.acmeTheme) private var theme
  @Environment(\.layoutDirection) private var dir
  var body: some View {
    GeometryReader { geometry in
      let width = geometry.size.width
      let height = geometry.size.height
      let fraction = hue ? model.h / 360 : model.s
      let stops =
        hue
        ? (0...6).map { PickerHsv(h: Double($0) * 60, s: 1, v: 1).color }
        : [.white, PickerHsv(h: model.h, s: 1, v: 1).color]
      ZStack {
        LinearGradient(colors: stops, startPoint: .leading, endPoint: .trailing)
        if !hue { LinearGradient(colors: [.clear, .black], startPoint: .top, endPoint: .bottom) }
        // A light line inside a dark one: one of the two stands out from any color under it.
        Circle().fill((hue ? PickerHsv(h: model.h, s: 1, v: 1) : model).color)
          .overlay(
            Circle().strokeBorder(
              theme.colors.colorPickerThumbLight, lineWidth: theme.border.widthThin)
          )
          .frame(width: theme.space.s4, height: theme.space.s4)
          .padding(theme.border.widthThin)
          .background(Circle().fill(theme.colors.colorPickerThumbDark))
          .position(x: fraction * width, y: (hue ? 0.5 : 1 - model.v) * height)
      }.clipShape(RoundedRectangle(cornerRadius: theme.radius.sm)).contentShape(Rectangle())
        .gesture(
          DragGesture(minimumDistance: 0, coordinateSpace: .local)
            .onChanged { e in update(at(e.location, geometry.size), false) }
            .onEnded { e in update(at(e.location, geometry.size), true) })
    }.frame(height: hue ? theme.sizes.targetMin : theme.space.s12 * 3)
      .accessibilityElement(children: .ignore).accessibilityLabel(label).accessibilityValue(
        model.hex
      )
      .accessibilityAdjustableAction { action in
        let delta = action == .increment ? 1.0 : -1.0
        update(
          hue
            ? PickerHsv(h: min(360, max(0, model.h + delta)), s: model.s, v: model.v)
            : PickerHsv(h: model.h, s: min(1, max(0, model.s + delta / 100)), v: model.v), true)
      }
  }
  private func at(_ p: CGPoint, _ size: CGSize) -> PickerHsv {
    let x = min(1, max(0, p.x / max(1, size.width)))
    let s = dir == .rightToLeft ? 1 - x : x
    return hue
      ? PickerHsv(h: s * 360, s: model.s, v: model.v)
      : PickerHsv(h: model.h, s: s, v: 1 - min(1, max(0, p.y / max(1, size.height))))
  }
}
public struct AcmeColorPicker: View {
  private let label: String
  private let value: Binding<String>?
  private let swatches: [String]
  private let description: String?
  private let error: String?
  private let disabled: Bool
  private let onCommit: ((String) -> Void)?
  @Environment(\.acmeTheme) private var theme
  @Environment(\.acmeLabels) private var labels
  @State private var own: PickerHsv
  @State private var open = false
  @State private var draft = ""
  @State private var editing = false
  @Environment(\.dynamicTypeSize) private var dynamicTypeSize
  public init(
    label: String, value: Binding<String>? = nil, swatches: [String] = [],
    description: String? = nil, error: String? = nil, disabled: Bool = false,
    onCommit: ((String) -> Void)? = nil
  ) {
    self.label = label
    self.value = value
    self.swatches = swatches
    self.description = description
    self.error = error
    self.disabled = disabled
    self.onCommit = onCommit
    _own = State(initialValue: PickerHsv.from(value?.wrappedValue ?? ""))
  }
  private var model: PickerHsv {
    guard let value else { return own }
    let hex = normalizedHex(value.wrappedValue) ?? "#000000"
    return own.hex == hex ? own : PickerHsv.from(hex)
  }
  private func change(_ next: PickerHsv, _ end: Bool) {
    guard !disabled else { return }
    let old = model.hex
    own = next
    draft = next.hex
    if next.hex != old { value?.wrappedValue = next.hex }
    if end { onCommit?(next.hex) }
  }
  private func finish() {
    if let normalized = normalizedHex(draft), normalized != model.hex {
      change(.from(normalized), true)
    } else {
      draft = model.hex
    }
  }
  /// Whether a swatch is the color the picker holds, however either was written.
  nonisolated static func isCurrent(swatch: String, value: String) -> Bool {
    guard let swatch = normalizedHex(swatch) else { return false }
    return swatch == normalizedHex(value)
  }
  /// The hex code is drawn in the theme's monospaced family where the app has it, and in the
  /// system's otherwise, at the size of body text.
  private var hexFont: UIFont {
    let size = theme.scaledFontSize(theme.typography.body, dynamicTypeSize: dynamicTypeSize)
    let installed = theme.font.familyMono.first { !UIFont.fontNames(forFamilyName: $0).isEmpty }
    return installed.flatMap { UIFont(name: $0, size: size) }
      ?? .monospacedSystemFont(ofSize: size, weight: .regular)
  }
  private func sample(_ value: PickerHsv) -> some View {
    RoundedRectangle(cornerRadius: theme.radius.sm).fill(value.color).overlay(
      RoundedRectangle(cornerRadius: theme.radius.sm).stroke(
        theme.colors.colorPickerBorder, lineWidth: theme.border.widthThin)
    ).frame(width: theme.sizes.iconLg, height: theme.sizes.iconLg)
  }
  public var body: some View {
    VStack(alignment: .leading, spacing: theme.space.s1) {
      AcmeText(label, variant: .label)
      SwiftUI.Button {
        draft = model.hex
        open = true
      } label: {
        HStack(spacing: theme.space.s2) {
          sample(model)
          AcmeText.styled(model.hex, variant: .body, tone: .inherit, color: theme.colors.colorPickerText)
        }
        .frame(minHeight: theme.sizes.targetMin)
        .contentShape(Rectangle())
      }.buttonStyle(.plain).accessibilityLabel(label).accessibilityValue(model.hex).disabled(
        disabled)
      if let note = error ?? description {
        AcmeText.styled(
          note, variant: .detail,
          color: error == nil ? theme.colors.colorPickerText : theme.colors.colorPickerError)
      }
    }
    .background(
      AcmeBottomSheet(open: $open, title: label) {
        VStack(alignment: .leading, spacing: theme.space.s3) {
          PickerArea(model: model, hue: false, label: labels.colorArea, update: change)
          PickerArea(model: model, hue: true, label: labels.hue, update: change)
          ScrollView(.horizontal) {
            HStack(spacing: theme.space.s1) {
              ForEach(Array(swatches.compactMap(normalizedHex).enumerated()), id: \.offset) {
                _, hex in
                SwiftUI.Button {
                  change(.from(hex), true)
                } label: {
                  sample(.from(hex)).frame(
                    minWidth: theme.sizes.targetMin, minHeight: theme.sizes.targetMin)
                }.buttonStyle(.plain).accessibilityLabel(hex).accessibilityAddTraits(
                  Self.isCurrent(swatch: hex, value: model.hex) ? .isSelected : [])
              }
            }
          }
          AcmeText(labels.hexColor, variant: .label)
          NativeSingleLineField(
            text: $draft, placeholder: nil, disabled: false, readOnly: false, maxLength: nil,
            traits: TextInputTraits(autocapitalization: .allCharacters, autocorrection: .no),
            font: hexFont, textColor: UIColor(theme.colors.colorPickerText),
            placeholderColor: UIColor(theme.colors.colorPickerText),
            tintColor: UIColor(theme.colors.colorPickerFocus), autoFocus: false,
            onFocusChange: { focused in
              editing = focused
              if !focused { finish() }
            }, onSubmit: finish
          )
          .accessibilityLabel(labels.hexColor)
          .padding(theme.space.s2)
          .frame(minHeight: theme.sizes.targetMin)
          .overlay(
            RoundedRectangle(cornerRadius: theme.radius.sm).strokeBorder(
              theme.colors.colorPickerBorder, lineWidth: theme.border.widthThin))
        }.padding(.horizontal, theme.space.s4)
      }
    ).onChange(of: open) { was, now in if was && !now && editing { finish() } }.onChange(
      of: disabled
    ) { _, off in if off { open = false } }
    .onChange(of: model.hex) { _, hex in if !editing { draft = hex } }
  }
}
