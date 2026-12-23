import SwiftUI

/// What the feed around a Message knows of it. SwiftUI has no live region that announces what is
/// added to it, so a message that arrived after its feed opened announces itself.
struct FeedArrival: Sendable {
    let isNew: @MainActor @Sendable () -> Bool
}

extension EnvironmentValues {
    /// Nil outside a Conversation.
    @Entry var acmeFeedArrival: FeedArrival?
}
