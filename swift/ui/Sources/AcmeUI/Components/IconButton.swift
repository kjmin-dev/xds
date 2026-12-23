import SwiftUI

/// Icon-only button requiring an accessible `label` for VoiceOver.
public struct AcmeIconButton: View {
    private let icon: IconName
    private let label: String
    private let variant: ButtonVariantStyle?
    private let size: ControlSize?
    private let selected: Bool?
    private let disabled: Bool
    private let loading: Bool
    private let action: () -> Void

    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels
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
        self.variant = variant.map(ButtonVariantStyle.builtIn)
        self.size = size
        self.selected = selected
        self.disabled = disabled
        self.loading = loading
        self.action = action
    }

    public init(
        icon: IconName,
        label: String,
        variant: CustomButtonVariant,
        size: ControlSize? = nil,
        selected: Bool? = nil,
        disabled: Bool = false,
        loading: Bool = false,
        action: @escaping () -> Void
    ) {
        self.icon = icon
        self.label = label
        self.variant = .custom(variant)
        self.size = size
        self.selected = selected
        self.disabled = disabled
        self.loading = loading
        self.action = action
    }

    public init(
        icon: IconName,
        label: String,
        variant: ButtonVariantStyle,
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
        let resolvedVariant = variant ?? defaults.iconButton.resolvedVariant() ?? .builtIn(.ghost)
        let resolvedSize = size ?? defaults.iconButton.size ?? .md
        let inactive = disabled || !isEnabled
        let appearance = resolveButtonAppearance(resolvedVariant, theme: theme)
        let selectedSpec = appearance.selected
        let on = selected == true && !inactive
        let held = on && selectedSpec != nil
        let fillIcon = held && (selectedSpec?.fillIcon ?? false)
        let foreground: Color = if inactive {
            appearance.disabledForeground
        } else if let selectedSpec, held {
            selectedSpec.foreground
        } else {
            appearance.foreground
        }
        let iconSize: IconSize = resolvedSize == .lg ? .md : .sm

        SwiftUI.Button(action: action) {
            if loading {
                AcmeSpinner(size: .sm, color: foreground)
            } else {
                AcmeIcon(icon, size: iconSize, color: foreground, filled: fillIcon)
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
        .accessibilityValue(loading ? labels.stateLoading : "")
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}
