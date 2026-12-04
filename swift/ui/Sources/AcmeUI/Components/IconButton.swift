import SwiftUI

/// Icon-only button requiring an accessible `label` for VoiceOver.
public struct AcmeIconButton: View {
    private let icon: IconName
    private let label: String
    private let variant: ButtonVariant?
    private let size: ControlSize?
    private let selected: Bool?
    private let disabled: Bool
    private let loading: Bool
    private let action: () -> Void

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeDefaults) private var defaults
    @Environment(\.isEnabled) private var isEnabled

    public init(
        icon: IconName,
        label: String,
        variant: ButtonVariant? = nil,
        size: ControlSize? = nil,
        selected: Bool? = nil,
        disabled: Bool = false,
        loading: Bool = false,
        action: @escaping () -> Void
    ) {
        self.icon = icon
        self.label = label
        self.variant = variant
        self.size = size
        self.selected = selected
        self.disabled = disabled
        self.loading = loading
        self.action = action
    }

    public var body: some View {
        let resolvedVariant = variant ?? defaults.iconButton.variant ?? .ghost
        let resolvedSize = size ?? defaults.iconButton.size ?? .md
        let inactive = disabled || !isEnabled
        let on = selected == true && !inactive
        let c = theme.colors
        let look = resolveButtonLook(c, variant: resolvedVariant, selected: on)
        let foreground = inactive ? c.buttonDisabledText : look.text
        let iconSize: IconSize = resolvedSize == .lg ? .md : .sm

        SwiftUI.Button(action: action) {
            if loading {
                AcmeSpinner(size: .sm, color: foreground)
            } else {
                AcmeIcon(icon, size: iconSize, color: foreground, filled: on)
            }
        }
        .buttonStyle(
            AcmeActionButtonStyle(
                theme: theme,
                variant: resolvedVariant,
                size: resolvedSize,
                inactive: inactive,
                selected: on,
                fullWidth: false,
                iconOnly: true
            )
        )
        .disabled(inactive || loading)
        .accessibilityLabel(label)
        .accessibilityValue(loading ? "Loading" : "")
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}
