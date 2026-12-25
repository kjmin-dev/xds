import SwiftUI
import UIKit

public struct AcmeWheelOption: Sendable, Hashable, Identifiable {
    public var id: String { value }
    public let value: String
    public let label: String
    public let disabled: Bool

    public init(value: String, label: String, disabled: Bool = false) {
        self.value = value
        self.label = label
        self.disabled = disabled
    }
}

/// Touch-native drum wheel backed by `UIPickerView`, which turns under the finger, settles on an
/// option and clicks as each one passes.
public struct AcmeWheelPicker: View {
    private let label: String
    private let options: [AcmeWheelOption]
    private let value: String
    private let disabled: Bool
    private let onChange: ((String) -> Void)?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.legibilityWeight) private var legibilityWeight

    public init(
        label: String,
        options: [AcmeWheelOption],
        value: String,
        disabled: Bool = false,
        onChange: ((String) -> Void)? = nil
    ) {
        self.label = label
        self.options = options
        self.value = value
        self.disabled = disabled
        self.onChange = onChange
    }

    /// The option the wheel settles on when it stops at `index`: the next one that can be chosen in
    /// the direction it turned, so that a turn onto a disabled option goes on past it, or the last
    /// one before it at the end of the wheel.
    static func enabledIndex(near index: Int, from previous: Int?, in options: [AcmeWheelOption]) -> Int? {
        guard options.indices.contains(index) else { return nil }
        let after = (index..<options.count).first { !options[$0].disabled }
        let before = (0...index).last { !options[$0].disabled }
        return (previous ?? index) > index ? before ?? after : after ?? before
    }

    public var body: some View {
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let row = theme.scaledFontSize(theme.typography.body, dynamicTypeSize: dynamicTypeSize)
            + theme.space.s4

        VStack(alignment: .leading, spacing: theme.space.s1_5) {
            AcmeText.styled(
                label, variant: .label, tone: .inherit, color: inactive ? c.textDisabled : c.textPrimary
            )
            // The wheel says it.
            .accessibilityHidden(true)

            Wheel(
                label: label,
                options: options,
                value: value,
                disabled: inactive,
                animates: !theme.reducedMotion,
                rowHeight: row,
                font: theme.resolvedUIFont(
                    theme.typography.body,
                    dynamicTypeSize: dynamicTypeSize,
                    boldText: legibilityWeight == .bold
                ),
                color: UIColor(inactive ? c.textDisabled : c.textPrimary),
                disabledColor: UIColor(c.textDisabled),
                onChange: onChange
            )
            // Two options on each side of the chosen one.
            .frame(height: row * 5)
            .background(c.backgroundSurface)
            .clipShape(shape)
            .overlay(shape.strokeBorder(c.borderDefault, lineWidth: theme.border.widthThin))
        }
    }
}

private struct Wheel: UIViewRepresentable {
    let label: String
    let options: [AcmeWheelOption]
    let value: String
    let disabled: Bool
    let animates: Bool
    let rowHeight: CGFloat
    let font: UIFont
    let color: UIColor
    let disabledColor: UIColor
    let onChange: ((String) -> Void)?

    func makeCoordinator() -> Coordinator {
        Coordinator(self)
    }

    func makeUIView(context: Context) -> UIPickerView {
        let picker = UIPickerView()
        picker.dataSource = context.coordinator
        picker.delegate = context.coordinator
        // Its own width is that of a screen.
        picker.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        return picker
    }

    func updateUIView(_ picker: UIPickerView, context: Context) {
        let before = context.coordinator.parent
        context.coordinator.parent = self
        if before.options != options || before.rowHeight != rowHeight || before.font != font
            || before.color != color
        {
            picker.reloadAllComponents()
        }
        picker.isUserInteractionEnabled = !disabled
        context.coordinator.turn(picker, toValue: value, animated: context.coordinator.turned)
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView: UIPickerView, context: Context) -> CGSize? {
        proposal.replacingUnspecifiedDimensions(by: uiView.intrinsicContentSize)
    }

    @MainActor
    final class Coordinator: NSObject, UIPickerViewDataSource, UIPickerViewAccessibilityDelegate {
        var parent: Wheel
        /// Whether the wheel has been turned to its first value, which it opens at.
        private(set) var turned = false
        /// Where the wheel last settled.
        private var row: Int?

        init(_ parent: Wheel) {
            self.parent = parent
        }

        func turn(_ picker: UIPickerView, toValue value: String, animated: Bool) {
            turned = true
            guard let next = parent.options.firstIndex(where: { $0.value == value }) else { return }
            row = next
            if picker.selectedRow(inComponent: 0) != next {
                picker.selectRow(next, inComponent: 0, animated: animated && parent.animates)
            }
        }

        func numberOfComponents(in pickerView: UIPickerView) -> Int { 1 }

        func pickerView(_ pickerView: UIPickerView, numberOfRowsInComponent component: Int) -> Int {
            parent.options.count
        }

        func pickerView(_ pickerView: UIPickerView, rowHeightForComponent component: Int) -> CGFloat {
            parent.rowHeight
        }

        func pickerView(
            _ pickerView: UIPickerView, viewForRow row: Int, forComponent component: Int,
            reusing view: UIView?
        ) -> UIView {
            let text = view as? UILabel ?? UILabel()
            let option = parent.options[row]
            text.text = option.label
            text.font = parent.font
            text.textColor = option.disabled ? parent.disabledColor : parent.color
            text.textAlignment = .center
            text.adjustsFontSizeToFitWidth = true
            text.minimumScaleFactor = 0.7
            return text
        }

        /// The picker is no element itself, but its one column is.
        func pickerView(
            _ pickerView: UIPickerView, accessibilityLabelForComponent component: Int
        ) -> String? {
            parent.label
        }

        func pickerView(_ pickerView: UIPickerView, didSelectRow row: Int, inComponent component: Int) {
            let settled = AcmeWheelPicker.enabledIndex(near: row, from: self.row, in: parent.options)
            guard let settled else { return }
            if settled != row {
                pickerView.selectRow(settled, inComponent: 0, animated: parent.animates)
            }
            self.row = settled
            let value = parent.options[settled].value
            if value != parent.value { parent.onChange?(value) }
            // The app has the last word: a value it did not take turns the wheel back.
            DispatchQueue.main.async { [weak self, weak pickerView] in
                guard let self, let pickerView else { return }
                turn(pickerView, toValue: parent.value, animated: true)
            }
        }
    }
}
