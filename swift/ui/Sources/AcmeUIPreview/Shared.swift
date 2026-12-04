import AcmeUI
import SwiftUI

/// Fixed reference date for deterministic calendar and date-range preview captures.
public let previewReferenceDate = CalendarDate(year: 2026, month: 12, day: 15)

/// Standard card container framing one section in the design preview.
public struct PreviewSection<Content: View>: View {
    private let title: String
    private let description: String?
    private let content: Content

    @Environment(\.acmeTheme) private var theme

    public init(
        _ title: String,
        description: String? = nil,
        @ViewBuilder content: () -> Content
    ) {
        self.title = title
        self.description = description
        self.content = content()
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: theme.space.s3) {
            AcmeSectionHeader(title: title, description: description, level: 2)
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
