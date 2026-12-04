import SwiftUI

public enum PopoverPlacement: String, Sendable, Hashable {
    case top
    case bottom
    case leading
    case trailing
}

/// Contextual popover. On touch clients, opens as a bottom sheet titled with `title`.
public struct AcmePopover<Trigger: View, Content: View>: View {
    @Binding private var open: Bool
    private let title: String
    private let placement: PopoverPlacement
    private let closeLabel: String?
    private let trigger: (@escaping () -> Void) -> Trigger
    private let content: () -> Content

    @Environment(\.acmeTheme) private var theme

    public init(
        open: Binding<Bool>,
        title: String,
        placement: PopoverPlacement = .bottom,
        closeLabel: String? = nil,
        @ViewBuilder trigger: @escaping (@escaping () -> Void) -> Trigger,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self._open = open
        self.title = title
        self.placement = placement
        self.closeLabel = closeLabel
        self.trigger = trigger
        self.content = content
    }

    public var body: some View {
        trigger { open.toggle() }
            .background(
                AcmeBottomSheet(open: $open, title: title, closeLabel: closeLabel) {
                    VStack(alignment: .leading, spacing: theme.space.s3) {
                        content()
                    }
                    .padding(.horizontal, theme.space.s4)
                    .padding(.top, theme.space.s1)
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            )
    }
}
