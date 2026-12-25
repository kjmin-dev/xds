import SwiftUI

/// Binary on/off switch animated with the fast spring token.
public struct AcmeSwitch: View {
    private let label: String
    @Binding private var checked: Bool
    private let disabled: Bool

    @Environment(\.acmeTheme) private var theme
    @Environment(\.isEnabled) private var isEnabled

    public init(_ label: String, checked: Binding<Bool>, disabled: Bool = false) {
        self.label = label
        self._checked = checked
        self.disabled = disabled
    }

    public var body: some View {
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let w = theme.sizes.switchWidth
        let h = theme.sizes.switchHeight
        let inset = theme.space.s0_5
        let thumbDiameter = h - inset * 2
        let trackColor = inactive
            ? c.switchDisabledTrack
            : (checked ? c.switchTrackOn : c.switchTrack)
        let thumbColor = inactive ? c.switchDisabledThumb : c.switchThumb

        SwiftUI.Button {
            withAnimation(theme.fastSpring) {
                checked.toggle()
            }
        } label: {
            HStack(spacing: theme.space.s3) {
                AcmeText.styled(
                    label,
                    variant: .body,
                    tone: .inherit,
                    color: inactive ? c.textDisabled : c.textPrimary
                )
                Spacer(minLength: theme.space.s2)
                ZStack(alignment: checked ? .trailing : .leading) {
                    Capsule()
                        .fill(trackColor)
                        .frame(width: w, height: h)
                    Circle()
                        .fill(thumbColor)
                        .frame(width: thumbDiameter, height: thumbDiameter)
                        .padding(inset)
                        .acmeShadow(theme.shadow.subtle)
                }
            }
            .frame(minHeight: theme.sizes.targetMin)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(inactive)
        // The system's own toggle, which it reads in its language.
        .accessibilityRepresentation {
            Toggle(label, isOn: $checked).disabled(inactive)
        }
    }
}
