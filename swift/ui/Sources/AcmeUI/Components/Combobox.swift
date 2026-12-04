import SwiftUI

/// Searchable option picker. On touch clients, opens a bottom sheet with a search field at top
/// over full list rows; pressing Search selects the first matching option.
public struct AcmeCombobox<Value: Hashable & Sendable>: View {
    private let label: String?
    private let options: [SelectOption<Value>]
    @Binding private var value: Value?
    private let placeholder: String
    private let description: String?
    private let error: String?
    private let emptyLabel: String?
    private let disabled: Bool

    @State private var isOpen = false
    @State private var query = ""
    @Environment(\.acmeTheme) private var theme
    @Environment(\.acmeLabels) private var labels

    public init(
        label: String? = nil,
        options: [SelectOption<Value>],
        value: Binding<Value?>,
        placeholder: String = "Search options",
        description: String? = nil,
        error: String? = nil,
        emptyLabel: String? = nil,
        disabled: Bool = false
    ) {
        self.label = label
        self.options = options
        self._value = value
        self.placeholder = placeholder
        self.description = description
        self.error = error
        self.emptyLabel = emptyLabel
        self.disabled = disabled
    }

    private var displayText: String? {
        guard let value else { return nil }
        return options.first(where: { $0.value == value })?.label
    }

    private var filteredOptions: [SelectOption<Value>] {
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return options }
        return options.filter {
            $0.label.localizedCaseInsensitiveContains(trimmed)
                || ($0.description?.localizedCaseInsensitiveContains(trimmed) ?? false)
        }
    }

    public var body: some View {
        PickerTriggerField(
            label: label,
            displayText: displayText,
            placeholder: placeholder,
            description: description,
            error: error,
            disabled: disabled,
            trailingIcon: .chevronsUpDown
        ) {
            query = ""
            isOpen = true
        }
        .background(
            AcmeBottomSheet(open: $isOpen, title: label ?? placeholder) {
                VStack(spacing: theme.space.s3) {
                    AcmeSearchField(
                        value: $query,
                        placeholder: placeholder,
                        autoFocus: true,
                        onSubmit: {
                            if let first = filteredOptions.first(where: { !$0.disabled }) {
                                value = first.value
                                isOpen = false
                            }
                        }
                    )
                    .padding(.horizontal, theme.space.s4)

                    if filteredOptions.isEmpty {
                        AcmeText(
                            emptyLabel ?? labels.noMatches,
                            variant: .detail,
                            tone: .secondary,
                            alignment: .center
                        )
                        .padding(theme.space.s6)
                        .frame(maxWidth: .infinity)
                    } else {
                        ScrollView(.vertical) {
                            LazyVStack(spacing: 0) {
                                ForEach(filteredOptions) { option in
                                    let selected = option.value == value
                                    AcmeListRow(
                                        title: option.label,
                                        description: option.description,
                                        disabled: option.disabled,
                                        selected: selected,
                                        onPress: {
                                            value = option.value
                                            isOpen = false
                                        }
                                    ) {
                                        if selected {
                                            AcmeIcon(
                                                .check,
                                                size: .sm,
                                                color: theme.colors.accentDefault
                                            )
                                        }
                                    }
                                }
                            }
                        }
                        .frame(maxHeight: 320)
                    }
                }
            }
        )
    }
}
