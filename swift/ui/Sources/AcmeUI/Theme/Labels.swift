// The names the components give their own parts, in the app's language: a sheet's close action,
// a top bar's back button, a banner's dismiss button. Every xds client shares the same keys and
// English defaults from `labels` in design/components.json.

import SwiftUI

/// Partial label overrides provided to `AcmeLabels`. Any nil field inherits from enclosing scopes.
public struct ComponentLabels: Sendable, Equatable {
    // keep-sorted start
    public var back: String?
    public var breadcrumb: String?
    public var clear: String?
    public var close: String?
    public var decrement: String?
    public var dismiss: String?
    public var done: String?
    public var end: String?
    public var increment: String?
    public var nextMonth: String?
    public var nextPage: String?
    public var noMatches: String?
    public var pagination: String?
    public var pinDigit: String?
    public var previousMonth: String?
    public var previousPage: String?
    public var sortedAscending: String?
    public var sortedDescending: String?
    public var start: String?
    public var stepCompleted: String?
    // keep-sorted end

    public init(
        // keep-sorted start
        back: String? = nil,
        breadcrumb: String? = nil,
        clear: String? = nil,
        close: String? = nil,
        decrement: String? = nil,
        dismiss: String? = nil,
        done: String? = nil,
        end: String? = nil,
        increment: String? = nil,
        nextMonth: String? = nil,
        nextPage: String? = nil,
        noMatches: String? = nil,
        pagination: String? = nil,
        pinDigit: String? = nil,
        previousMonth: String? = nil,
        previousPage: String? = nil,
        sortedAscending: String? = nil,
        sortedDescending: String? = nil,
        start: String? = nil,
        stepCompleted: String? = nil
        // keep-sorted end
    ) {
        self.back = back
        self.decrement = decrement
        self.increment = increment
        self.pinDigit = pinDigit
        self.stepCompleted = stepCompleted
        self.breadcrumb = breadcrumb
        self.clear = clear
        self.close = close
        self.dismiss = dismiss
        self.done = done
        self.end = end
        self.nextMonth = nextMonth
        self.nextPage = nextPage
        self.noMatches = noMatches
        self.pagination = pagination
        self.previousMonth = previousMonth
        self.previousPage = previousPage
        self.sortedAscending = sortedAscending
        self.sortedDescending = sortedDescending
        self.start = start
    }
}

/// The resolved labels in effect, every key populated. Held to `design/components.json` by tests.
public struct BuiltInLabels: Sendable, Equatable {
    // keep-sorted start
    public let back: String
    public let breadcrumb: String
    public let clear: String
    public let close: String
    public let decrement: String
    public let dismiss: String
    public let done: String
    public let end: String
    public let increment: String
    public let nextMonth: String
    public let nextPage: String
    public let noMatches: String
    public let pagination: String
    public let pinDigit: String
    public let previousMonth: String
    public let previousPage: String
    public let sortedAscending: String
    public let sortedDescending: String
    public let start: String
    public let stepCompleted: String
    // keep-sorted end

    public init(
        // keep-sorted start
        back: String,
        breadcrumb: String,
        clear: String,
        close: String,
        decrement: String,
        dismiss: String,
        done: String,
        end: String,
        increment: String,
        nextMonth: String,
        nextPage: String,
        noMatches: String,
        pagination: String,
        pinDigit: String,
        previousMonth: String,
        previousPage: String,
        sortedAscending: String,
        sortedDescending: String,
        start: String,
        stepCompleted: String
        // keep-sorted end
    ) {
        self.back = back
        self.decrement = decrement
        self.increment = increment
        self.pinDigit = pinDigit
        self.stepCompleted = stepCompleted
        self.breadcrumb = breadcrumb
        self.clear = clear
        self.close = close
        self.dismiss = dismiss
        self.done = done
        self.end = end
        self.nextMonth = nextMonth
        self.nextPage = nextPage
        self.noMatches = noMatches
        self.pagination = pagination
        self.previousMonth = previousMonth
        self.previousPage = previousPage
        self.sortedAscending = sortedAscending
        self.sortedDescending = sortedDescending
        self.start = start
    }

    public static let english = BuiltInLabels(
        // keep-sorted start
        back: "Back",
        breadcrumb: "Breadcrumb",
        clear: "Clear",
        close: "Close",
        decrement: "Decrease",
        dismiss: "Dismiss",
        done: "Done",
        end: "End",
        increment: "Increase",
        nextMonth: "Next month",
        nextPage: "Next page",
        noMatches: "No matches",
        pagination: "Pagination",
        pinDigit: "Digit {index} of {length}",
        previousMonth: "Previous month",
        previousPage: "Previous page",
        sortedAscending: "Sorted ascending",
        sortedDescending: "Sorted descending",
        start: "Start",
        stepCompleted: "Completed"
        // keep-sorted end
    )

    /// The labels keyed by their names in `design/components.json`.
    public var dictionary: [String: String] {
        [
            // keep-sorted start
            "back": back,
            "breadcrumb": breadcrumb,
            "clear": clear,
            "close": close,
            "decrement": decrement,
            "dismiss": dismiss,
            "done": done,
            "end": end,
            "increment": increment,
            "nextMonth": nextMonth,
            "nextPage": nextPage,
            "noMatches": noMatches,
            "pagination": pagination,
            "pinDigit": pinDigit,
            "previousMonth": previousMonth,
            "previousPage": previousPage,
            "sortedAscending": sortedAscending,
            "sortedDescending": sortedDescending,
            "start": start,
            "stepCompleted": stepCompleted,
            // keep-sorted end
        ]
    }

    public func merging(_ inner: ComponentLabels) -> BuiltInLabels {
        BuiltInLabels(
            // keep-sorted start
            back: inner.back ?? back,
            breadcrumb: inner.breadcrumb ?? breadcrumb,
            clear: inner.clear ?? clear,
            close: inner.close ?? close,
            decrement: inner.decrement ?? decrement,
            dismiss: inner.dismiss ?? dismiss,
            done: inner.done ?? done,
            end: inner.end ?? end,
            increment: inner.increment ?? increment,
            nextMonth: inner.nextMonth ?? nextMonth,
            nextPage: inner.nextPage ?? nextPage,
            noMatches: inner.noMatches ?? noMatches,
            pagination: inner.pagination ?? pagination,
            pinDigit: inner.pinDigit ?? pinDigit,
            previousMonth: inner.previousMonth ?? previousMonth,
            previousPage: inner.previousPage ?? previousPage,
            sortedAscending: inner.sortedAscending ?? sortedAscending,
            sortedDescending: inner.sortedDescending ?? sortedDescending,
            start: inner.start ?? start,
            stepCompleted: inner.stepCompleted ?? stepCompleted
            // keep-sorted end
        )
    }
}

/// Provides localized built-in component labels to its subtree, merging with enclosing scopes.
public struct AcmeLabels<Content: View>: View {
    private let value: ComponentLabels
    private let content: Content

    @Environment(\.acmeLabels) private var outer

    public init(_ value: ComponentLabels, @ViewBuilder content: () -> Content) {
        self.value = value
        self.content = content()
    }

    public var body: some View {
        content.environment(\.acmeLabels, outer.merging(value))
    }
}

public extension View {
    /// Applies built-in label overrides to this view subtree, merging with any outer labels.
    func acmeLabels(_ labels: ComponentLabels) -> some View {
        AcmeLabels(labels) { self }
    }
}
