import SwiftUI
import UIKit

/// Input traits forwarded directly to the underlying `UITextField` / `UITextView`.
public struct TextInputTraits: Sendable, Equatable {
    public var keyboardType: UIKeyboardType
    public var textContentType: UITextContentType?
    public var autocapitalization: UITextAutocapitalizationType
    public var autocorrection: UITextAutocorrectionType
    public var returnKeyType: UIReturnKeyType
    public var isSecure: Bool

    public init(
        keyboardType: UIKeyboardType = .default,
        textContentType: UITextContentType? = nil,
        autocapitalization: UITextAutocapitalizationType = .sentences,
        autocorrection: UITextAutocorrectionType = .default,
        returnKeyType: UIReturnKeyType = .default,
        isSecure: Bool = false
    ) {
        self.keyboardType = keyboardType
        self.textContentType = textContentType
        self.autocapitalization = autocapitalization
        self.autocorrection = autocorrection
        self.returnKeyType = returnKeyType
        self.isSecure = isSecure
    }
}

/// Text input field backed by UIKit (`UITextField` / `UITextView`) inside xds token chrome.
public struct AcmeTextField<Leading: View, Trailing: View>: View {
    private let label: String?
    @Binding private var value: String
    private let placeholder: String?
    private let description: String?
    private let error: String?
    private let disabled: Bool
    private let readOnly: Bool
    private let multiline: Bool
    private let rows: Int
    private let maxLength: Int?
    private let secure: Bool
    private let traits: TextInputTraits
    private let onSubmit: (() -> Void)?
    private let leading: Leading?
    private let trailing: Trailing?

    @Environment(\.acmeTheme) private var theme
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.legibilityWeight) private var legibilityWeight
    @State private var isFocused = false

    public init(
        label: String? = nil,
        value: Binding<String>,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        disabled: Bool = false,
        readOnly: Bool = false,
        multiline: Bool = false,
        rows: Int = 3,
        maxLength: Int? = nil,
        secure: Bool = false,
        traits: TextInputTraits = TextInputTraits(),
        onSubmit: (() -> Void)? = nil,
        @ViewBuilder leading: () -> Leading,
        @ViewBuilder trailing: () -> Trailing
    ) {
        self.label = label
        self._value = value
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.disabled = disabled
        self.readOnly = readOnly
        self.multiline = multiline
        self.rows = max(2, rows)
        self.maxLength = maxLength
        self.secure = secure
        self.traits = traits
        self.onSubmit = onSubmit
        self.leading = leading()
        self.trailing = trailing()
    }

    public var body: some View {
        let c = theme.colors
        let inactive = disabled || !isEnabled
        let invalid = error != nil
        let borderColor: Color = invalid
            ? c.fieldBorderInvalid
            : (isFocused ? c.fieldBorderFocus : c.fieldBorder)
        let borderWidth: CGFloat = (invalid || isFocused)
            ? theme.border.widthThick
            : theme.border.widthThin
        let background = inactive ? c.backgroundDisabled : c.fieldBackground
        let textColor = inactive ? c.textDisabled : c.fieldText
        let shape = RoundedRectangle(cornerRadius: theme.radius.md, style: .continuous)
        let uiFont = theme.resolvedUIFont(
            theme.typography.body,
            dynamicTypeSize: dynamicTypeSize,
            boldText: legibilityWeight == .bold
        )
        let effectiveTraits = TextInputTraits(
            keyboardType: traits.keyboardType,
            textContentType: traits.textContentType,
            autocapitalization: traits.autocapitalization,
            autocorrection: traits.autocorrection,
            returnKeyType: traits.returnKeyType,
            isSecure: traits.isSecure || secure
        )

        VStack(alignment: .leading, spacing: theme.space.s1_5) {
            if let label {
                AcmeText.styled(
                    label,
                    variant: .label,
                    tone: .inherit,
                    color: inactive ? c.textDisabled : c.textPrimary
                )
            }

            HStack(alignment: multiline ? .top : .center, spacing: theme.space.s2) {
                if let leading {
                    leading
                }

                if multiline {
                    ZStack(alignment: .topLeading) {
                        if value.isEmpty, let placeholder {
                            AcmeText.styled(
                                placeholder,
                                variant: .body,
                                tone: .inherit,
                                color: c.fieldPlaceholder
                            )
                            .allowsHitTesting(false)
                        }
                        NativeMultilineField(
                            text: $value,
                            disabled: inactive,
                            readOnly: readOnly,
                            maxLength: maxLength,
                            traits: traits,
                            font: uiFont,
                            textColor: UIColor(textColor),
                            tintColor: UIColor(c.accentDefault),
                            onFocusChange: { isFocused = $0 }
                        )
                    }
                    .frame(minHeight: theme.typography.body.lineHeight * CGFloat(rows))
                } else {
                    NativeSingleLineField(
                        text: $value,
                        placeholder: placeholder,
                        disabled: inactive,
                        readOnly: readOnly,
                        maxLength: maxLength,
                        traits: effectiveTraits,
                        font: uiFont,
                        textColor: UIColor(textColor),
                        placeholderColor: UIColor(c.fieldPlaceholder),
                        tintColor: UIColor(c.accentDefault),
                        autoFocus: false,
                        onFocusChange: { isFocused = $0 },
                        onSubmit: onSubmit
                    )
                    .frame(minHeight: theme.sizes.controlMd - theme.space.s4)
                }

                if let trailing {
                    trailing
                }
            }
            .padding(.horizontal, theme.space.s3)
            .padding(.vertical, multiline ? theme.space.s2_5 : theme.space.s2)
            .frame(minHeight: theme.sizes.controlMd)
            .background(shape.fill(background))
            .overlay(shape.strokeBorder(borderColor, lineWidth: borderWidth))

            if let error {
                AcmeText(error, variant: .footnote, tone: .danger)
            } else if description != nil || maxLength != nil {
                HStack {
                    if let description {
                        AcmeText(description, variant: .footnote, tone: .secondary)
                    }
                    Spacer(minLength: 0)
                    if let maxLength {
                        AcmeText(
                            "\(value.count)/\(maxLength)",
                            variant: .footnote,
                            tone: .secondary
                        )
                    }
                }
            }
        }
    }
}

public extension AcmeTextField where Leading == EmptyView, Trailing == EmptyView {
    init(
        label: String? = nil,
        value: Binding<String>,
        placeholder: String? = nil,
        description: String? = nil,
        error: String? = nil,
        disabled: Bool = false,
        readOnly: Bool = false,
        multiline: Bool = false,
        rows: Int = 3,
        maxLength: Int? = nil,
        secure: Bool = false,
        traits: TextInputTraits = TextInputTraits(),
        onSubmit: (() -> Void)? = nil
    ) {
        self.label = label
        self._value = value
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.disabled = disabled
        self.readOnly = readOnly
        self.multiline = multiline
        self.rows = max(2, rows)
        self.maxLength = maxLength
        self.secure = secure
        self.traits = traits
        self.onSubmit = onSubmit
        self.leading = nil
        self.trailing = nil
    }
}
