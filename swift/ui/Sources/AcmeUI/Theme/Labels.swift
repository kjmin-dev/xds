// The names the components give their own parts, in the app's language: a sheet's close action,
// a top bar's back button, a banner's dismiss button. Every xds client shares the same keys and
// English defaults from `labels` in design/components.json.

import SwiftUI

/// Partial label overrides provided to `AcmeLabels`. Any nil field inherits from enclosing scopes.
public struct ComponentLabels: Sendable, Equatable {
    // keep-sorted start
    public var approve: String?
    public var approved: String?
    public var assistant: String?
    public var attach: String?
    public var back: String?
    public var breadcrumb: String?
    public var browseFiles: String?
    public var cancel: String?
    public var choose: String?
    public var clear: String?
    public var close: String?
    public var collapse: String?
    public var collapseRow: String?
    public var colorArea: String?
    public var columns: String?
    public var complete: String?
    public var confirm: String?
    public var copied: String?
    public var copy: String?
    public var createOption: String?
    public var dateField: String?
    public var decrement: String?
    public var dismiss: String?
    public var done: String?
    public var dropFiles: String?
    public var edit: String?
    public var editCell: String?
    public var edited: String?
    public var end: String?
    public var expand: String?
    public var expandRow: String?
    public var filterColumn: String?
    public var finish: String?
    public var helpful: String?
    public var hexColor: String?
    public var hue: String?
    public var increment: String?
    public var jumpToLatest: String?
    public var model: String?
    public var moreActions: String?
    public var moveColumn: String?
    public var moveDown: String?
    public var moveUp: String?
    public var navigation: String?
    public var next: String?
    public var nextBranch: String?
    public var nextMonth: String?
    public var nextPage: String?
    public var nextSlide: String?
    public var noMatches: String?
    public var notHelpful: String?
    public var optional: String?
    public var pagination: String?
    public var pinDigit: String?
    public var preview: String?
    public var previousBranch: String?
    public var previousMonth: String?
    public var previousPage: String?
    public var previousSlide: String?
    public var reasoning: String?
    public var refresh: String?
    public var regenerate: String?
    public var reject: String?
    public var rejected: String?
    public var removeItem: String?
    public var resizeColumn: String?
    public var resizePane: String?
    public var riskHigh: String?
    public var riskLow: String?
    public var riskMedium: String?
    public var selectAll: String?
    public var selectRow: String?
    public var send: String?
    public var showLess: String?
    public var showMore: String?
    public var skip: String?
    public var sortedAscending: String?
    public var sortedDescending: String?
    public var sources: String?
    public var start: String?
    public var stateCollapsed: String?
    public var stateExpanded: String?
    public var stateLoading: String?
    public var stateSelected: String?
    public var statusError: String?
    public var statusPending: String?
    public var statusRunning: String?
    public var statusSuccess: String?
    public var stepCompleted: String?
    public var stepProgress: String?
    public var stop: String?
    public var system: String?
    public var timeField: String?
    public var toolInput: String?
    public var toolOutput: String?
    public var trend: String?
    public var user: String?
    public var zoom: String?
    // keep-sorted end

    public init(
        // keep-sorted start
        approve: String? = nil,
        approved: String? = nil,
        assistant: String? = nil,
        attach: String? = nil,
        back: String? = nil,
        breadcrumb: String? = nil,
        browseFiles: String? = nil,
        cancel: String? = nil,
        choose: String? = nil,
        clear: String? = nil,
        close: String? = nil,
        collapse: String? = nil,
        collapseRow: String? = nil,
        colorArea: String? = nil,
        columns: String? = nil,
        complete: String? = nil,
        confirm: String? = nil,
        copied: String? = nil,
        copy: String? = nil,
        createOption: String? = nil,
        dateField: String? = nil,
        decrement: String? = nil,
        dismiss: String? = nil,
        done: String? = nil,
        dropFiles: String? = nil,
        edit: String? = nil,
        editCell: String? = nil,
        edited: String? = nil,
        end: String? = nil,
        expand: String? = nil,
        expandRow: String? = nil,
        filterColumn: String? = nil,
        finish: String? = nil,
        helpful: String? = nil,
        hexColor: String? = nil,
        hue: String? = nil,
        increment: String? = nil,
        jumpToLatest: String? = nil,
        model: String? = nil,
        moreActions: String? = nil,
        moveColumn: String? = nil,
        moveDown: String? = nil,
        moveUp: String? = nil,
        navigation: String? = nil,
        next: String? = nil,
        nextBranch: String? = nil,
        nextMonth: String? = nil,
        nextPage: String? = nil,
        nextSlide: String? = nil,
        noMatches: String? = nil,
        notHelpful: String? = nil,
        optional: String? = nil,
        pagination: String? = nil,
        pinDigit: String? = nil,
        preview: String? = nil,
        previousBranch: String? = nil,
        previousMonth: String? = nil,
        previousPage: String? = nil,
        previousSlide: String? = nil,
        reasoning: String? = nil,
        refresh: String? = nil,
        regenerate: String? = nil,
        reject: String? = nil,
        rejected: String? = nil,
        removeItem: String? = nil,
        resizeColumn: String? = nil,
        resizePane: String? = nil,
        riskHigh: String? = nil,
        riskLow: String? = nil,
        riskMedium: String? = nil,
        selectAll: String? = nil,
        selectRow: String? = nil,
        send: String? = nil,
        showLess: String? = nil,
        showMore: String? = nil,
        skip: String? = nil,
        sortedAscending: String? = nil,
        sortedDescending: String? = nil,
        sources: String? = nil,
        start: String? = nil,
        stateCollapsed: String? = nil,
        stateExpanded: String? = nil,
        stateLoading: String? = nil,
        stateSelected: String? = nil,
        statusError: String? = nil,
        statusPending: String? = nil,
        statusRunning: String? = nil,
        statusSuccess: String? = nil,
        stepCompleted: String? = nil,
        stepProgress: String? = nil,
        stop: String? = nil,
        system: String? = nil,
        timeField: String? = nil,
        toolInput: String? = nil,
        toolOutput: String? = nil,
        trend: String? = nil,
        user: String? = nil,
        zoom: String? = nil
        // keep-sorted end
    ) {
        self.approve = approve
        self.approved = approved
        self.assistant = assistant
        self.attach = attach
        self.back = back
        self.breadcrumb = breadcrumb
        self.browseFiles = browseFiles
        self.cancel = cancel
        self.clear = clear
        self.close = close
        self.confirm = confirm
        self.copied = copied
        self.copy = copy
        self.createOption = createOption
        self.decrement = decrement
        self.dismiss = dismiss
        self.done = done
        self.dropFiles = dropFiles
        self.edit = edit
        self.end = end
        self.helpful = helpful
        self.increment = increment
        self.jumpToLatest = jumpToLatest
        self.model = model
        self.moreActions = moreActions
        self.moveColumn = moveColumn
        self.moveDown = moveDown
        self.moveUp = moveUp
        self.navigation = navigation
        self.next = next
        self.nextBranch = nextBranch
        self.nextMonth = nextMonth
        self.notHelpful = notHelpful
        self.optional = optional
        self.expand = expand
        self.expandRow = expandRow
        self.collapse = collapse
        self.collapseRow = collapseRow
        self.columns = columns
        self.complete = complete
        self.editCell = editCell
        self.edited = edited
        self.filterColumn = filterColumn
        self.finish = finish
        self.resizeColumn = resizeColumn
        self.resizePane = resizePane
        self.choose = choose
        self.stateCollapsed = stateCollapsed
        self.dateField = dateField
        self.stateExpanded = stateExpanded
        self.stateLoading = stateLoading
        self.stateSelected = stateSelected
        self.timeField = timeField
        self.trend = trend
        self.riskHigh = riskHigh
        self.riskLow = riskLow
        self.riskMedium = riskMedium
        self.selectAll = selectAll
        self.selectRow = selectRow
        self.previousBranch = previousBranch
        self.previousSlide = previousSlide
        self.nextSlide = nextSlide
        self.colorArea = colorArea
        self.hue = hue
        self.hexColor = hexColor
        self.nextPage = nextPage
        self.noMatches = noMatches
        self.pagination = pagination
        self.pinDigit = pinDigit
        self.preview = preview
        self.previousMonth = previousMonth
        self.previousPage = previousPage
        self.reasoning = reasoning
        self.refresh = refresh
        self.regenerate = regenerate
        self.reject = reject
        self.rejected = rejected
        self.removeItem = removeItem
        self.send = send
        self.showLess = showLess
        self.showMore = showMore
        self.skip = skip
        self.sortedAscending = sortedAscending
        self.sortedDescending = sortedDescending
        self.sources = sources
        self.start = start
        self.statusError = statusError
        self.statusPending = statusPending
        self.statusRunning = statusRunning
        self.statusSuccess = statusSuccess
        self.stepCompleted = stepCompleted
        self.stepProgress = stepProgress
        self.stop = stop
        self.system = system
        self.toolInput = toolInput
        self.toolOutput = toolOutput
        self.user = user
        self.zoom = zoom
    }

    /// Builds `ComponentLabels` from a generated `LabelPreset`.
    public static func fromPreset(_ preset: LabelPreset) -> ComponentLabels {
        ComponentLabels(
            // keep-sorted start
            approve: preset.approve,
            approved: preset.approved,
            assistant: preset.assistant,
            attach: preset.attach,
            back: preset.back,
            breadcrumb: preset.breadcrumb,
            browseFiles: preset.browseFiles,
            cancel: preset.cancel,
            choose: preset.choose,
            clear: preset.clear,
            close: preset.close,
            collapse: preset.collapse,
            collapseRow: preset.collapseRow,
            colorArea: preset.colorArea,
            columns: preset.columns,
            complete: preset.complete,
            confirm: preset.confirm,
            copied: preset.copied,
            copy: preset.copy,
            createOption: preset.createOption,
            dateField: preset.dateField,
            decrement: preset.decrement,
            dismiss: preset.dismiss,
            done: preset.done,
            dropFiles: preset.dropFiles,
            edit: preset.edit,
            editCell: preset.editCell,
            edited: preset.edited,
            end: preset.end,
            expand: preset.expand,
            expandRow: preset.expandRow,
            filterColumn: preset.filterColumn,
            finish: preset.finish,
            helpful: preset.helpful,
            hexColor: preset.hexColor,
            hue: preset.hue,
            increment: preset.increment,
            jumpToLatest: preset.jumpToLatest,
            model: preset.model,
            moreActions: preset.moreActions,
            moveColumn: preset.moveColumn,
            moveDown: preset.moveDown,
            moveUp: preset.moveUp,
            navigation: preset.navigation,
            next: preset.next,
            nextBranch: preset.nextBranch,
            nextMonth: preset.nextMonth,
            nextPage: preset.nextPage,
            nextSlide: preset.nextSlide,
            noMatches: preset.noMatches,
            notHelpful: preset.notHelpful,
            optional: preset.optional,
            pagination: preset.pagination,
            pinDigit: preset.pinDigit,
            preview: preset.preview,
            previousBranch: preset.previousBranch,
            previousMonth: preset.previousMonth,
            previousPage: preset.previousPage,
            previousSlide: preset.previousSlide,
            reasoning: preset.reasoning,
            refresh: preset.refresh,
            regenerate: preset.regenerate,
            reject: preset.reject,
            rejected: preset.rejected,
            removeItem: preset.removeItem,
            resizeColumn: preset.resizeColumn,
            resizePane: preset.resizePane,
            riskHigh: preset.riskHigh,
            riskLow: preset.riskLow,
            riskMedium: preset.riskMedium,
            selectAll: preset.selectAll,
            selectRow: preset.selectRow,
            send: preset.send,
            showLess: preset.showLess,
            showMore: preset.showMore,
            skip: preset.skip,
            sortedAscending: preset.sortedAscending,
            sortedDescending: preset.sortedDescending,
            sources: preset.sources,
            start: preset.start,
            stateCollapsed: preset.stateCollapsed,
            stateExpanded: preset.stateExpanded,
            stateLoading: preset.stateLoading,
            stateSelected: preset.stateSelected,
            statusError: preset.statusError,
            statusPending: preset.statusPending,
            statusRunning: preset.statusRunning,
            statusSuccess: preset.statusSuccess,
            stepCompleted: preset.stepCompleted,
            stepProgress: preset.stepProgress,
            stop: preset.stop,
            system: preset.system,
            timeField: preset.timeField,
            toolInput: preset.toolInput,
            toolOutput: preset.toolOutput,
            trend: preset.trend,
            user: preset.user,
            zoom: preset.zoom
            // keep-sorted end
        )
    }

    /// Returns the built-in component labels for a `LabelLocale`.
    public static func forLocale(_ locale: LabelLocale) -> ComponentLabels {
        fromPreset(locale.preset)
    }

    /// Resolves a BCP-47 locale tag (such as `"ko-KR"` or `"ar-SA"`) to built-in labels.
    public static func forLocale(_ identifier: String) -> ComponentLabels {
        forLocale(LabelLocale.fromTag(identifier))
    }

    /// Resolves a Foundation `Locale` to built-in component labels.
    public static func forLocale(_ locale: Locale) -> ComponentLabels {
        forLocale(locale.identifier)
    }
}

/// The resolved labels in effect, every key populated. Held to `design/components.json` by tests.
public struct BuiltInLabels: Sendable, Equatable {
    // keep-sorted start
    public let approve: String
    public let approved: String
    public let assistant: String
    public let attach: String
    public let back: String
    public let breadcrumb: String
    public let browseFiles: String
    public let cancel: String
    public let choose: String
    public let clear: String
    public let close: String
    public let collapse: String
    public let collapseRow: String
    public let colorArea: String
    public let columns: String
    public let complete: String
    public let confirm: String
    public let copied: String
    public let copy: String
    public let createOption: String
    public let dateField: String
    public let decrement: String
    public let dismiss: String
    public let done: String
    public let dropFiles: String
    public let edit: String
    public let editCell: String
    public let edited: String
    public let end: String
    public let expand: String
    public let expandRow: String
    public let filterColumn: String
    public let finish: String
    public let helpful: String
    public let hexColor: String
    public let hue: String
    public let increment: String
    public let jumpToLatest: String
    public let model: String
    public let moreActions: String
    public let moveColumn: String
    public let moveDown: String
    public let moveUp: String
    public let navigation: String
    public let next: String
    public let nextBranch: String
    public let nextMonth: String
    public let nextPage: String
    public let nextSlide: String
    public let noMatches: String
    public let notHelpful: String
    public let optional: String
    public let pagination: String
    public let pinDigit: String
    public let preview: String
    public let previousBranch: String
    public let previousMonth: String
    public let previousPage: String
    public let previousSlide: String
    public let reasoning: String
    public let refresh: String
    public let regenerate: String
    public let reject: String
    public let rejected: String
    public let removeItem: String
    public let resizeColumn: String
    public let resizePane: String
    public let riskHigh: String
    public let riskLow: String
    public let riskMedium: String
    public let selectAll: String
    public let selectRow: String
    public let send: String
    public let showLess: String
    public let showMore: String
    public let skip: String
    public let sortedAscending: String
    public let sortedDescending: String
    public let sources: String
    public let start: String
    public let stateCollapsed: String
    public let stateExpanded: String
    public let stateLoading: String
    public let stateSelected: String
    public let statusError: String
    public let statusPending: String
    public let statusRunning: String
    public let statusSuccess: String
    public let stepCompleted: String
    public let stepProgress: String
    public let stop: String
    public let system: String
    public let timeField: String
    public let toolInput: String
    public let toolOutput: String
    public let trend: String
    public let user: String
    public let zoom: String
    // keep-sorted end

    public init(
        // keep-sorted start
        approve: String,
        approved: String,
        assistant: String,
        attach: String,
        back: String,
        breadcrumb: String,
        browseFiles: String,
        cancel: String,
        choose: String,
        clear: String,
        close: String,
        collapse: String,
        collapseRow: String,
        colorArea: String,
        columns: String,
        complete: String,
        confirm: String,
        copied: String,
        copy: String,
        createOption: String,
        dateField: String,
        decrement: String,
        dismiss: String,
        done: String,
        dropFiles: String,
        edit: String,
        editCell: String,
        edited: String,
        end: String,
        expand: String,
        expandRow: String,
        filterColumn: String,
        finish: String,
        helpful: String,
        hexColor: String,
        hue: String,
        increment: String,
        jumpToLatest: String,
        model: String,
        moreActions: String,
        moveColumn: String,
        moveDown: String,
        moveUp: String,
        navigation: String,
        next: String,
        nextBranch: String,
        nextMonth: String,
        nextPage: String,
        nextSlide: String,
        noMatches: String,
        notHelpful: String,
        optional: String,
        pagination: String,
        pinDigit: String,
        preview: String,
        previousBranch: String,
        previousMonth: String,
        previousPage: String,
        previousSlide: String,
        reasoning: String,
        refresh: String,
        regenerate: String,
        reject: String,
        rejected: String,
        removeItem: String,
        resizeColumn: String,
        resizePane: String,
        riskHigh: String,
        riskLow: String,
        riskMedium: String,
        selectAll: String,
        selectRow: String,
        send: String,
        showLess: String,
        showMore: String,
        skip: String,
        sortedAscending: String,
        sortedDescending: String,
        sources: String,
        start: String,
        stateCollapsed: String,
        stateExpanded: String,
        stateLoading: String,
        stateSelected: String,
        statusError: String,
        statusPending: String,
        statusRunning: String,
        statusSuccess: String,
        stepCompleted: String,
        stepProgress: String,
        stop: String,
        system: String,
        timeField: String,
        toolInput: String,
        toolOutput: String,
        trend: String,
        user: String,
        zoom: String
        // keep-sorted end
    ) {
        self.approve = approve
        self.approved = approved
        self.assistant = assistant
        self.attach = attach
        self.back = back
        self.breadcrumb = breadcrumb
        self.browseFiles = browseFiles
        self.cancel = cancel
        self.clear = clear
        self.close = close
        self.confirm = confirm
        self.copied = copied
        self.copy = copy
        self.createOption = createOption
        self.decrement = decrement
        self.dismiss = dismiss
        self.done = done
        self.dropFiles = dropFiles
        self.edit = edit
        self.end = end
        self.helpful = helpful
        self.increment = increment
        self.jumpToLatest = jumpToLatest
        self.model = model
        self.moreActions = moreActions
        self.moveColumn = moveColumn
        self.moveDown = moveDown
        self.moveUp = moveUp
        self.navigation = navigation
        self.next = next
        self.nextBranch = nextBranch
        self.nextMonth = nextMonth
        self.notHelpful = notHelpful
        self.optional = optional
        self.expand = expand
        self.expandRow = expandRow
        self.collapse = collapse
        self.collapseRow = collapseRow
        self.columns = columns
        self.complete = complete
        self.editCell = editCell
        self.edited = edited
        self.filterColumn = filterColumn
        self.finish = finish
        self.resizeColumn = resizeColumn
        self.resizePane = resizePane
        self.choose = choose
        self.stateCollapsed = stateCollapsed
        self.dateField = dateField
        self.stateExpanded = stateExpanded
        self.stateLoading = stateLoading
        self.stateSelected = stateSelected
        self.timeField = timeField
        self.trend = trend
        self.riskHigh = riskHigh
        self.riskLow = riskLow
        self.riskMedium = riskMedium
        self.selectAll = selectAll
        self.selectRow = selectRow
        self.previousBranch = previousBranch
        self.previousSlide = previousSlide
        self.nextSlide = nextSlide
        self.colorArea = colorArea
        self.hue = hue
        self.hexColor = hexColor
        self.nextPage = nextPage
        self.noMatches = noMatches
        self.pagination = pagination
        self.pinDigit = pinDigit
        self.preview = preview
        self.previousMonth = previousMonth
        self.previousPage = previousPage
        self.reasoning = reasoning
        self.refresh = refresh
        self.regenerate = regenerate
        self.reject = reject
        self.rejected = rejected
        self.removeItem = removeItem
        self.send = send
        self.showLess = showLess
        self.showMore = showMore
        self.skip = skip
        self.sortedAscending = sortedAscending
        self.sortedDescending = sortedDescending
        self.sources = sources
        self.start = start
        self.statusError = statusError
        self.statusPending = statusPending
        self.statusRunning = statusRunning
        self.statusSuccess = statusSuccess
        self.stepCompleted = stepCompleted
        self.stepProgress = stepProgress
        self.stop = stop
        self.system = system
        self.toolInput = toolInput
        self.toolOutput = toolOutput
        self.user = user
        self.zoom = zoom
    }

    public static let english = BuiltInLabels(
        // keep-sorted start
        approve: "Approve",
        approved: "Approved",
        assistant: "Assistant",
        attach: "Attach",
        back: "Back",
        breadcrumb: "Breadcrumb",
        browseFiles: "Choose files",
        cancel: "Cancel",
        choose: "Select…",
        clear: "Clear",
        close: "Close",
        collapse: "Collapse",
        collapseRow: "Collapse row",
        colorArea: "Color area",
        columns: "Columns",
        complete: "Complete",
        confirm: "Confirm",
        copied: "Copied",
        copy: "Copy",
        createOption: "Create \"{name}\"",
        dateField: "{name} date",
        decrement: "Decrease",
        dismiss: "Dismiss",
        done: "Done",
        dropFiles: "Drop files here",
        edit: "Edit",
        editCell: "Edit cell",
        edited: "Edited",
        end: "End",
        expand: "Expand",
        expandRow: "Expand row",
        filterColumn: "Filter column",
        finish: "Finish",
        helpful: "Helpful",
        hexColor: "Hex color",
        hue: "Hue",
        increment: "Increase",
        jumpToLatest: "Jump to latest",
        model: "Model",
        moreActions: "More actions",
        moveColumn: "Move column",
        moveDown: "Move down",
        moveUp: "Move up",
        navigation: "Navigation",
        next: "Next",
        nextBranch: "Next branch",
        nextMonth: "Next month",
        nextPage: "Next page",
        nextSlide: "Next slide",
        noMatches: "No matches",
        notHelpful: "Not helpful",
        optional: "Optional",
        pagination: "Pagination",
        pinDigit: "Digit {index} of {length}",
        preview: "Preview",
        previousBranch: "Previous branch",
        previousMonth: "Previous month",
        previousPage: "Previous page",
        previousSlide: "Previous slide",
        reasoning: "Reasoning",
        refresh: "Refresh",
        regenerate: "Regenerate",
        reject: "Reject",
        rejected: "Rejected",
        removeItem: "Remove {name}",
        resizeColumn: "Resize column",
        resizePane: "Resize pane",
        riskHigh: "High risk",
        riskLow: "Low risk",
        riskMedium: "Medium risk",
        selectAll: "Select all",
        selectRow: "Select row",
        send: "Send",
        showLess: "Show less",
        showMore: "Show more",
        skip: "Skip",
        sortedAscending: "Sorted ascending",
        sortedDescending: "Sorted descending",
        sources: "Sources",
        start: "Start",
        stateCollapsed: "Collapsed",
        stateExpanded: "Expanded",
        stateLoading: "Loading",
        stateSelected: "Selected",
        statusError: "Error",
        statusPending: "Pending",
        statusRunning: "Running",
        statusSuccess: "Success",
        stepCompleted: "Completed",
        stepProgress: "Step {index} of {length}",
        stop: "Stop",
        system: "System",
        timeField: "{name} time",
        toolInput: "Input",
        toolOutput: "Output",
        trend: "{name} trend",
        user: "User",
        zoom: "Zoom"
        // keep-sorted end
    )

    /// Builds `BuiltInLabels` from a generated `LabelPreset`.
    public static func fromPreset(_ preset: LabelPreset) -> BuiltInLabels {
        BuiltInLabels(
            // keep-sorted start
            approve: preset.approve,
            approved: preset.approved,
            assistant: preset.assistant,
            attach: preset.attach,
            back: preset.back,
            breadcrumb: preset.breadcrumb,
            browseFiles: preset.browseFiles,
            cancel: preset.cancel,
            choose: preset.choose,
            clear: preset.clear,
            close: preset.close,
            collapse: preset.collapse,
            collapseRow: preset.collapseRow,
            colorArea: preset.colorArea,
            columns: preset.columns,
            complete: preset.complete,
            confirm: preset.confirm,
            copied: preset.copied,
            copy: preset.copy,
            createOption: preset.createOption,
            dateField: preset.dateField,
            decrement: preset.decrement,
            dismiss: preset.dismiss,
            done: preset.done,
            dropFiles: preset.dropFiles,
            edit: preset.edit,
            editCell: preset.editCell,
            edited: preset.edited,
            end: preset.end,
            expand: preset.expand,
            expandRow: preset.expandRow,
            filterColumn: preset.filterColumn,
            finish: preset.finish,
            helpful: preset.helpful,
            hexColor: preset.hexColor,
            hue: preset.hue,
            increment: preset.increment,
            jumpToLatest: preset.jumpToLatest,
            model: preset.model,
            moreActions: preset.moreActions,
            moveColumn: preset.moveColumn,
            moveDown: preset.moveDown,
            moveUp: preset.moveUp,
            navigation: preset.navigation,
            next: preset.next,
            nextBranch: preset.nextBranch,
            nextMonth: preset.nextMonth,
            nextPage: preset.nextPage,
            nextSlide: preset.nextSlide,
            noMatches: preset.noMatches,
            notHelpful: preset.notHelpful,
            optional: preset.optional,
            pagination: preset.pagination,
            pinDigit: preset.pinDigit,
            preview: preset.preview,
            previousBranch: preset.previousBranch,
            previousMonth: preset.previousMonth,
            previousPage: preset.previousPage,
            previousSlide: preset.previousSlide,
            reasoning: preset.reasoning,
            refresh: preset.refresh,
            regenerate: preset.regenerate,
            reject: preset.reject,
            rejected: preset.rejected,
            removeItem: preset.removeItem,
            resizeColumn: preset.resizeColumn,
            resizePane: preset.resizePane,
            riskHigh: preset.riskHigh,
            riskLow: preset.riskLow,
            riskMedium: preset.riskMedium,
            selectAll: preset.selectAll,
            selectRow: preset.selectRow,
            send: preset.send,
            showLess: preset.showLess,
            showMore: preset.showMore,
            skip: preset.skip,
            sortedAscending: preset.sortedAscending,
            sortedDescending: preset.sortedDescending,
            sources: preset.sources,
            start: preset.start,
            stateCollapsed: preset.stateCollapsed,
            stateExpanded: preset.stateExpanded,
            stateLoading: preset.stateLoading,
            stateSelected: preset.stateSelected,
            statusError: preset.statusError,
            statusPending: preset.statusPending,
            statusRunning: preset.statusRunning,
            statusSuccess: preset.statusSuccess,
            stepCompleted: preset.stepCompleted,
            stepProgress: preset.stepProgress,
            stop: preset.stop,
            system: preset.system,
            timeField: preset.timeField,
            toolInput: preset.toolInput,
            toolOutput: preset.toolOutput,
            trend: preset.trend,
            user: preset.user,
            zoom: preset.zoom
            // keep-sorted end
        )
    }

    /// Returns the built-in labels for a `LabelLocale`.
    public static func forLocale(_ locale: LabelLocale) -> BuiltInLabels {
        fromPreset(locale.preset)
    }

    /// Resolves a BCP-47 locale tag (such as `"ko-KR"` or `"ar-SA"`) to built-in labels.
    public static func forLocale(_ identifier: String) -> BuiltInLabels {
        forLocale(LabelLocale.fromTag(identifier))
    }

    /// Resolves a Foundation `Locale` to built-in labels.
    public static func forLocale(_ locale: Locale) -> BuiltInLabels {
        forLocale(locale.identifier)
    }

    /// Formats `createOption` replacing `{name}` with `name`.
    public func formatCreateOption(_ name: String) -> String {
        createOption.replacingOccurrences(of: "{name}", with: name)
    }

    /// Formats `removeItem` replacing `{name}` with `name`.
    public func formatRemoveItem(_ name: String) -> String {
        removeItem.replacingOccurrences(of: "{name}", with: name)
    }

    /// Formats `stepProgress` replacing `{index}`, counted from one, and `{length}`.
    public func formatStepProgress(_ index: Int, of length: Int) -> String {
        stepProgress
            .replacingOccurrences(of: "{index}", with: "\(index)")
            .replacingOccurrences(of: "{length}", with: "\(length)")
    }

    /// The labels keyed by their names in `design/components.json`.
    public var dictionary: [String: String] {
        [
            // keep-sorted start
            "approve": approve,
            "approved": approved,
            "assistant": assistant,
            "attach": attach,
            "back": back,
            "breadcrumb": breadcrumb,
            "browseFiles": browseFiles,
            "cancel": cancel,
            "choose": choose,
            "clear": clear,
            "close": close,
            "collapse": collapse,
            "collapseRow": collapseRow,
            "colorArea": colorArea,
            "columns": columns,
            "complete": complete,
            "confirm": confirm,
            "copied": copied,
            "copy": copy,
            "createOption": createOption,
            "dateField": dateField,
            "decrement": decrement,
            "dismiss": dismiss,
            "done": done,
            "dropFiles": dropFiles,
            "edit": edit,
            "editCell": editCell,
            "edited": edited,
            "end": end,
            "expand": expand,
            "expandRow": expandRow,
            "filterColumn": filterColumn,
            "finish": finish,
            "helpful": helpful,
            "hexColor": hexColor,
            "hue": hue,
            "increment": increment,
            "jumpToLatest": jumpToLatest,
            "model": model,
            "moreActions": moreActions,
            "moveColumn": moveColumn,
            "moveDown": moveDown,
            "moveUp": moveUp,
            "navigation": navigation,
            "next": next,
            "nextBranch": nextBranch,
            "nextMonth": nextMonth,
            "nextPage": nextPage,
            "nextSlide": nextSlide,
            "noMatches": noMatches,
            "notHelpful": notHelpful,
            "optional": optional,
            "pagination": pagination,
            "pinDigit": pinDigit,
            "preview": preview,
            "previousBranch": previousBranch,
            "previousMonth": previousMonth,
            "previousPage": previousPage,
            "previousSlide": previousSlide,
            "reasoning": reasoning,
            "refresh": refresh,
            "regenerate": regenerate,
            "reject": reject,
            "rejected": rejected,
            "removeItem": removeItem,
            "resizeColumn": resizeColumn,
            "resizePane": resizePane,
            "riskHigh": riskHigh,
            "riskLow": riskLow,
            "riskMedium": riskMedium,
            "selectAll": selectAll,
            "selectRow": selectRow,
            "send": send,
            "showLess": showLess,
            "showMore": showMore,
            "skip": skip,
            "sortedAscending": sortedAscending,
            "sortedDescending": sortedDescending,
            "sources": sources,
            "start": start,
            "stateCollapsed": stateCollapsed,
            "stateExpanded": stateExpanded,
            "stateLoading": stateLoading,
            "stateSelected": stateSelected,
            "statusError": statusError,
            "statusPending": statusPending,
            "statusRunning": statusRunning,
            "statusSuccess": statusSuccess,
            "stepCompleted": stepCompleted,
            "stepProgress": stepProgress,
            "stop": stop,
            "system": system,
            "timeField": timeField,
            "toolInput": toolInput,
            "toolOutput": toolOutput,
            "trend": trend,
            "user": user,
            "zoom": zoom,
            // keep-sorted end
        ]
    }

    public func merging(_ inner: ComponentLabels) -> BuiltInLabels {
        BuiltInLabels(
            // keep-sorted start
            approve: inner.approve ?? approve,
            approved: inner.approved ?? approved,
            assistant: inner.assistant ?? assistant,
            attach: inner.attach ?? attach,
            back: inner.back ?? back,
            breadcrumb: inner.breadcrumb ?? breadcrumb,
            browseFiles: inner.browseFiles ?? browseFiles,
            cancel: inner.cancel ?? cancel,
            choose: inner.choose ?? choose,
            clear: inner.clear ?? clear,
            close: inner.close ?? close,
            collapse: inner.collapse ?? collapse,
            collapseRow: inner.collapseRow ?? collapseRow,
            colorArea: inner.colorArea ?? colorArea,
            columns: inner.columns ?? columns,
            complete: inner.complete ?? complete,
            confirm: inner.confirm ?? confirm,
            copied: inner.copied ?? copied,
            copy: inner.copy ?? copy,
            createOption: inner.createOption ?? createOption,
            dateField: inner.dateField ?? dateField,
            decrement: inner.decrement ?? decrement,
            dismiss: inner.dismiss ?? dismiss,
            done: inner.done ?? done,
            dropFiles: inner.dropFiles ?? dropFiles,
            edit: inner.edit ?? edit,
            editCell: inner.editCell ?? editCell,
            edited: inner.edited ?? edited,
            end: inner.end ?? end,
            expand: inner.expand ?? expand,
            expandRow: inner.expandRow ?? expandRow,
            filterColumn: inner.filterColumn ?? filterColumn,
            finish: inner.finish ?? finish,
            helpful: inner.helpful ?? helpful,
            hexColor: inner.hexColor ?? hexColor,
            hue: inner.hue ?? hue,
            increment: inner.increment ?? increment,
            jumpToLatest: inner.jumpToLatest ?? jumpToLatest,
            model: inner.model ?? model,
            moreActions: inner.moreActions ?? moreActions,
            moveColumn: inner.moveColumn ?? moveColumn,
            moveDown: inner.moveDown ?? moveDown,
            moveUp: inner.moveUp ?? moveUp,
            navigation: inner.navigation ?? navigation,
            next: inner.next ?? next,
            nextBranch: inner.nextBranch ?? nextBranch,
            nextMonth: inner.nextMonth ?? nextMonth,
            nextPage: inner.nextPage ?? nextPage,
            nextSlide: inner.nextSlide ?? nextSlide,
            noMatches: inner.noMatches ?? noMatches,
            notHelpful: inner.notHelpful ?? notHelpful,
            optional: inner.optional ?? optional,
            pagination: inner.pagination ?? pagination,
            pinDigit: inner.pinDigit ?? pinDigit,
            preview: inner.preview ?? preview,
            previousBranch: inner.previousBranch ?? previousBranch,
            previousMonth: inner.previousMonth ?? previousMonth,
            previousPage: inner.previousPage ?? previousPage,
            previousSlide: inner.previousSlide ?? previousSlide,
            reasoning: inner.reasoning ?? reasoning,
            refresh: inner.refresh ?? refresh,
            regenerate: inner.regenerate ?? regenerate,
            reject: inner.reject ?? reject,
            rejected: inner.rejected ?? rejected,
            removeItem: inner.removeItem ?? removeItem,
            resizeColumn: inner.resizeColumn ?? resizeColumn,
            resizePane: inner.resizePane ?? resizePane,
            riskHigh: inner.riskHigh ?? riskHigh,
            riskLow: inner.riskLow ?? riskLow,
            riskMedium: inner.riskMedium ?? riskMedium,
            selectAll: inner.selectAll ?? selectAll,
            selectRow: inner.selectRow ?? selectRow,
            send: inner.send ?? send,
            showLess: inner.showLess ?? showLess,
            showMore: inner.showMore ?? showMore,
            skip: inner.skip ?? skip,
            sortedAscending: inner.sortedAscending ?? sortedAscending,
            sortedDescending: inner.sortedDescending ?? sortedDescending,
            sources: inner.sources ?? sources,
            start: inner.start ?? start,
            stateCollapsed: inner.stateCollapsed ?? stateCollapsed,
            stateExpanded: inner.stateExpanded ?? stateExpanded,
            stateLoading: inner.stateLoading ?? stateLoading,
            stateSelected: inner.stateSelected ?? stateSelected,
            statusError: inner.statusError ?? statusError,
            statusPending: inner.statusPending ?? statusPending,
            statusRunning: inner.statusRunning ?? statusRunning,
            statusSuccess: inner.statusSuccess ?? statusSuccess,
            stepCompleted: inner.stepCompleted ?? stepCompleted,
            stepProgress: inner.stepProgress ?? stepProgress,
            stop: inner.stop ?? stop,
            system: inner.system ?? system,
            timeField: inner.timeField ?? timeField,
            toolInput: inner.toolInput ?? toolInput,
            toolOutput: inner.toolOutput ?? toolOutput,
            trend: inner.trend ?? trend,
            user: inner.user ?? user,
            zoom: inner.zoom ?? zoom
            // keep-sorted end
        )
    }
}

/// Provides localized built-in component labels to its subtree, merging with enclosing scopes.
public struct AcmeLabels<Content: View>: View {
    private let locale: LabelLocale?
    private let applyDirection: Bool
    private let value: ComponentLabels
    private let content: Content

    @Environment(\.acmeLabels) private var outer

    public init(_ value: ComponentLabels, @ViewBuilder content: () -> Content) {
        self.locale = nil
        self.applyDirection = false
        self.value = value
        self.content = content()
    }

    public init(
        locale: LabelLocale,
        _ value: ComponentLabels = ComponentLabels(),
        applyDirection: Bool = false,
        @ViewBuilder content: () -> Content
    ) {
        self.locale = locale
        self.applyDirection = applyDirection
        self.value = value
        self.content = content()
    }

    public init(
        locale identifier: String,
        _ value: ComponentLabels = ComponentLabels(),
        applyDirection: Bool = false,
        @ViewBuilder content: () -> Content
    ) {
        self.locale = LabelLocale.fromTag(identifier)
        self.applyDirection = applyDirection
        self.value = value
        self.content = content()
    }

    public init(
        locale: Locale,
        _ value: ComponentLabels = ComponentLabels(),
        applyDirection: Bool = false,
        @ViewBuilder content: () -> Content
    ) {
        self.locale = LabelLocale.fromTag(locale.identifier)
        self.applyDirection = applyDirection
        self.value = value
        self.content = content()
    }

    public var body: some View {
        let base = locale.map(BuiltInLabels.forLocale) ?? outer
        let labeled = content.environment(\.acmeLabels, base.merging(value))
        if applyDirection, let locale {
            labeled.environment(
                \.layoutDirection,
                locale.direction == .rtl ? .rightToLeft : .leftToRight
            )
        } else {
            labeled
        }
    }
}

public extension View {
    /// Applies built-in label overrides to this view subtree, merging with any outer labels.
    func acmeLabels(_ labels: ComponentLabels) -> some View {
        AcmeLabels(labels) { self }
    }

    /// Applies a built-in locale preset and optional overrides to this view subtree.
    func acmeLabels(
        locale: LabelLocale,
        _ overrides: ComponentLabels = ComponentLabels(),
        applyDirection: Bool = false
    ) -> some View {
        AcmeLabels(locale: locale, overrides, applyDirection: applyDirection) { self }
    }

    /// Applies a built-in locale preset resolved from a BCP-47 tag and optional overrides.
    func acmeLabels(
        locale identifier: String,
        _ overrides: ComponentLabels = ComponentLabels(),
        applyDirection: Bool = false
    ) -> some View {
        AcmeLabels(locale: identifier, overrides, applyDirection: applyDirection) { self }
    }

    /// Applies a built-in locale preset resolved from a Foundation `Locale` and optional overrides.
    func acmeLabels(
        locale: Locale,
        _ overrides: ComponentLabels = ComponentLabels(),
        applyDirection: Bool = false
    ) -> some View {
        AcmeLabels(locale: locale, overrides, applyDirection: applyDirection) { self }
    }
}
