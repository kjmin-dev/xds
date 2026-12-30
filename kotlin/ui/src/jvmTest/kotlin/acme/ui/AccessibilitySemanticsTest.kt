package acme.ui

import acme.tokens.IconName
import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsNotSelected
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.swipeDown
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.v2.runComposeUiTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlinx.datetime.LocalDate

@OptIn(ExperimentalTestApi::class, ExperimentalComposeUiApi::class)
class AccessibilitySemanticsTest {
    private fun hasRole(role: Role): SemanticsMatcher =
        SemanticsMatcher.expectValue(SemanticsProperties.Role, role)

    private fun hasLiveRegion(mode: LiveRegionMode): SemanticsMatcher =
        SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, mode)

    private fun hasError(message: String): SemanticsMatcher =
        SemanticsMatcher.expectValue(SemanticsProperties.Error, message)

    private fun hasToggleableState(state: ToggleableState): SemanticsMatcher =
        SemanticsMatcher.expectValue(SemanticsProperties.ToggleableState, state)

    private fun hasAction(label: String, key: androidx.compose.ui.semantics.SemanticsPropertyKey<*>): SemanticsMatcher =
        SemanticsMatcher("has $label") { key in it.config }

    private fun hasCollectionInfo(rowCount: Int, columnCount: Int): SemanticsMatcher =
        SemanticsMatcher("CollectionInfo($rowCount x $columnCount)") { node ->
            val info = if (SemanticsProperties.CollectionInfo in node.config) node.config[SemanticsProperties.CollectionInfo] else null
            info != null && info.rowCount == rowCount && info.columnCount == columnCount
        }

    private fun hasCollectionItemInfo(rowIndex: Int, columnIndex: Int): SemanticsMatcher =
        SemanticsMatcher("CollectionItemInfo($rowIndex, $columnIndex)") { node ->
            val info = if (SemanticsProperties.CollectionItemInfo in node.config) node.config[SemanticsProperties.CollectionItemInfo] else null
            info != null && info.rowIndex == rowIndex && info.columnIndex == columnIndex
        }

    @Test
    fun colorSheetCommitsSwatchesAndKeepsTheAreaOpenWhileDragging() = runComposeUiTest {
        val committed = mutableListOf<String>()
        setContent {
            AcmeTheme(Mode.Light, Input.Touch) {
                var hex by remember { mutableStateOf("#3366CC") }
                ColorPicker("Accent", value = hex, swatches = listOf("#abc"),
                    onValueChange = { hex = it }, onCommit = { committed.add(it) })
            }
        }
        onNodeWithContentDescription("Accent").performClick()
        onNodeWithContentDescription("#AABBCC").performClick()
        assertEquals(listOf("#AABBCC"), committed)
        onNodeWithContentDescription("Color area").performTouchInput { swipeDown() }
        onNodeWithContentDescription("Hex color").assertIsDisplayed()
        assertEquals(2, committed.size)
    }

    @Test
    fun aLongPressOpensTheContextSheetWithNoShortcutHint() = runComposeUiTest {
        setContent {
            AcmeTheme(Mode.Light, Input.Touch) {
                Menu(label = "File actions", triggerMode = MenuTriggerMode.Context,
                    items = listOf(MenuItem.Action("Rename", {}, shortcut = "F2")),
                ) { open -> Button("Report", onClick = open) }
            }
        }
        onNodeWithText("Report").performClick()
        onAllNodesWithText("Rename").assertCountEquals(0)
        onNodeWithText("Report").performTouchInput { longClick() }
        onNodeWithText("Rename").assertIsDisplayed()
        onAllNodesWithText("F2").assertCountEquals(0)
        onNodeWithText("Rename").performClick()
        onAllNodesWithText("Rename").assertCountEquals(0)
    }

    // behavior: Checkbox.showsMixed
    @Test
    fun buttonsAndSelectionControlsExposeRolesNamesAndStates() = runComposeUiTest {
        var checked by mutableStateOf(false)
        var switched by mutableStateOf(true)
        var chipOn by mutableStateOf(false)
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Column {
                    Button("Save", onClick = {})
                    Button("Saving", onClick = {}, loading = true)
                    Button("Unavailable", onClick = {}, enabled = false)
                    Button("Bold", onClick = {}, selected = true)
                    IconButton(IconName.Settings, label = "Settings", onClick = {})
                    Checkbox(checked = checked, onCheckedChange = { checked = it }, label = "Accept terms")
                    Checkbox(checked = false, onCheckedChange = {}, label = "Mixed choice", indeterminate = true)
                    Switch(checked = switched, onCheckedChange = { switched = it }, label = "Notifications")
                    ChipBar(label = "Filters") {
                        Chip("Design", selected = chipOn, onClick = { chipOn = !chipOn })
                    }
                }
            }
        }

        onNodeWithText("Save").assert(hasRole(Role.Button)).assertIsEnabled()
        onNodeWithText("Saving").assert(hasRole(Role.Button)).assertIsNotEnabled()
        onNodeWithText("Unavailable").assert(hasRole(Role.Button)).assertIsNotEnabled()
        onNodeWithText("Bold")
            .assert(hasRole(Role.Button))
            .assert(hasToggleableState(ToggleableState.On))
        onNodeWithContentDescription("Settings").assert(hasRole(Role.Button)).assertIsEnabled()

        onNodeWithText("Accept terms")
            .assert(hasRole(Role.Checkbox))
            .assert(hasToggleableState(ToggleableState.Off))
            .performClick()
        onNodeWithText("Accept terms").assert(hasToggleableState(ToggleableState.On))

        onNodeWithText("Mixed choice")
            .assert(hasRole(Role.Checkbox))
            .assert(hasToggleableState(ToggleableState.Indeterminate))

        onNodeWithText("Notifications")
            .assert(hasRole(Role.Switch))
            .assert(hasToggleableState(ToggleableState.On))

        onNodeWithContentDescription("Filters")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.IsTraversalGroup, true))
        onNodeWithText("Design")
            .assert(hasRole(Role.Button))
            .assert(hasToggleableState(ToggleableState.Off))
            .performClick()
        onNodeWithText("Design").assert(hasToggleableState(ToggleableState.On))
    }

    @Test
    fun textFieldDeduplicatesLabelExposesErrorPasswordMaxLengthAndSearchFieldClearsOnEscape() = runComposeUiTest {
        var query by mutableStateOf("buttons")
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Column {
                    TextField(
                        label = "Email",
                        value = "bad",
                        onValueChange = {},
                        error = "Enter a valid address.",
                        maxLength = 40,
                    )
                    TextField(
                        label = "Password",
                        value = "secret",
                        onValueChange = {},
                        secure = true,
                        enabled = false,
                    )
                    SearchField(
                        label = "Search components",
                        value = query,
                        onValueChange = { query = it },
                    )
                }
            }
        }

        // FieldLabel clears its semantics so screen readers do not announce "Email" twice.
        onAllNodesWithText("Email").assertCountEquals(0)
        onNodeWithContentDescription("Email")
            .assert(hasError("Enter a valid address."))
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.MaxTextLength, 40))
        onNodeWithText("Enter a valid address.").assert(hasLiveRegion(LiveRegionMode.Polite))

        onNodeWithContentDescription("Password")
            .assertIsNotEnabled()
            .assert(hasAction("Password", SemanticsProperties.Password))

        onNodeWithContentDescription("Search components")
            .performClick()
            .performKeyInput { pressKey(Key.Escape) }
        waitForIdle()
        assertEquals("", query, "Escape should clear a non-empty SearchField")
    }

    @Test
    fun radioGroupSegmentedControlTabsAndTabBarExposeCollectionsAndKeyboardNavigation() = runComposeUiTest {
        var radio by mutableStateOf("a")
        var segment by mutableStateOf("day")
        var tab by mutableStateOf("overview")
        var bar by mutableStateOf("home")
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Column {
                    RadioGroup(
                        label = "Delivery",
                        options = listOf(RadioOption("a", "Standard"), RadioOption("b", "Express")),
                        value = radio,
                        onValueChange = { radio = it },
                        error = "Choose a speed.",
                    )
                    SegmentedControl(
                        options = listOf("day" to "Day", "week" to "Week"),
                        selected = segment,
                        onSelect = { segment = it },
                        label = "Period",
                    )
                    Tabs(
                        items = listOf(TabsItem("overview", "Overview"), TabsItem("tokens", "Tokens")),
                        value = tab,
                        onValueChange = { tab = it },
                        label = "Sections",
                    )
                    TabBar(
                        items = listOf(
                            TabItem("home", "Home") { Icon(IconName.Star) },
                            TabItem("search", "Search") { Icon(IconName.Search) },
                        ),
                        selected = bar,
                        onSelect = { bar = it },
                        label = "Main places",
                    )
                }
            }
        }

        onNodeWithContentDescription("Delivery")
            .assert(hasError("Choose a speed."))
            .assert(hasAction("CollectionInfo", SemanticsProperties.CollectionInfo))
        onNodeWithText("Standard")
            .assert(hasRole(Role.RadioButton))
            .assertIsSelected()
            .assert(hasError("Choose a speed."))
            .performClick()
            .performKeyInput { pressKey(Key.DirectionDown) }
        waitForIdle()
        assertEquals("b", radio)
        onNodeWithText("Express").assertIsSelected().assertIsFocused()

        onNodeWithContentDescription("Period")
            .assert(hasAction("CollectionInfo", SemanticsProperties.CollectionInfo))
        onNodeWithText("Day")
            .assert(hasRole(Role.RadioButton))
            .assertIsSelected()
            .performClick()
            .performKeyInput { pressKey(Key.DirectionRight) }
        waitForIdle()
        assertEquals("week", segment)

        onNodeWithContentDescription("Sections")
            .assert(hasAction("CollectionInfo", SemanticsProperties.CollectionInfo))
        onNodeWithText("Overview")
            .assert(hasRole(Role.Tab))
            .assertIsSelected()
            .performClick()
            .performKeyInput { pressKey(Key.DirectionRight) }
        waitForIdle()
        assertEquals("tokens", tab)

        onNodeWithContentDescription("Main places")
            .assert(hasAction("CollectionInfo", SemanticsProperties.CollectionInfo))
        onNodeWithText("Home")
            .assert(hasRole(Role.Tab))
            .assertIsSelected()
            .performClick()
            .performKeyInput { pressKey(Key.DirectionRight) }
        waitForIdle()
        assertEquals("search", bar)
    }

    @Test
    fun tablePaginationBreadcrumbAndLinkSemantics() = runComposeUiTest {
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Column {
                    Table(
                        label = "Files",
                        columns = listOf(
                            TableColumn("name", "Name", sortable = true),
                            TableColumn("owner", "Owner", sortable = false),
                        ),
                        rows = listOf(TableRow("1", listOf("Brief.pdf", "Ada"))),
                        sort = TableSort("name", SortDirection.Ascending),
                    )
                    Pagination(count = 10, value = 1, onValueChange = {})
                    Breadcrumb(
                        items = listOf(BreadcrumbItem("Workspace", onClick = {}), BreadcrumbItem("Tokens")),
                    )
                    Link("Documentation", href = "https://example.com")
                    Link("Archived guide", enabled = false)
                }
            }
        }

        onNodeWithContentDescription("Files")
            .assert(hasAction("CollectionInfo", SemanticsProperties.CollectionInfo))
        onNodeWithContentDescription("Name")
            .assert(hasRole(Role.Button))
            .assert(isHeading())
            .assert(hasStateDescription(ResolvedLabels.English.sortedAscending))
        // Non-sortable header merges heading + CollectionItemInfo with its visible text.
        onNodeWithText("Owner")
            .assert(isHeading())
            .assert(hasAction("CollectionItemInfo", SemanticsProperties.CollectionItemInfo))

        // Pagination hides decorative ellipsis and does not duplicate page numbers into Text + ContentDescription.
        onAllNodesWithText("…").assertCountEquals(0)
        onNodeWithContentDescription("1")
            .assert(hasRole(Role.Button))
            .assertIsSelected()
            .assert(SemanticsMatcher("no duplicate text") { SemanticsProperties.Text !in it.config })
        onNodeWithContentDescription(ResolvedLabels.English.previousPage).assertIsNotEnabled()

        onNodeWithContentDescription(ResolvedLabels.English.breadcrumb)
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.IsTraversalGroup, true))
        onNodeWithText("Tokens").assertIsSelected()

        // Disabled Link merges Disabled with its visible label on the same semantics node.
        onNodeWithText("Archived guide").assertIsNotEnabled()
    }

    @Test
    fun displayAndStatusComponentsExposeRolesHeadingsAndLiveRegions() = runComposeUiTest {
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Column {
                    Banner("Saved changes", tone = BannerTone.Success)
                    Banner("Connection lost", tone = BannerTone.Danger, onDismiss = {})
                    Spinner(label = "Loading files")
                    ProgressBar(0.5f, label = "Upload")
                    Avatar("Ada Lovelace")
                    EmptyState(IconName.Search, title = "No results", description = "Try another word.")
                    Card(title = "Yearly plan", selected = true) {}
                    Card(title = "Monthly plan", onClick = {}) {}
                    ListRow(title = "Offline cache", enabled = false)
                    ListRow(title = "Account", selected = true, onClick = {})
                    Accordion(
                        items = listOf(AccordionItem("a", "Details") { Text("Body") }),
                        expanded = emptySet(),
                        onExpandedChange = {},
                    )
                    Slider(value = 50f, onValueChange = {}, label = "Volume", enabled = false)
                }
            }
        }

        onNode(hasText("Saved changes") and hasLiveRegion(LiveRegionMode.Polite)).assertIsDisplayed()
        onNode(hasText("Connection lost") and hasLiveRegion(LiveRegionMode.Assertive)).assertIsDisplayed()
        onNodeWithContentDescription("Loading files")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo.Indeterminate))
            .assert(hasLiveRegion(LiveRegionMode.Polite))
        onNodeWithContentDescription("Upload")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo(0.5f, 0f..1f)))
        onNodeWithContentDescription("Ada Lovelace").assert(hasRole(Role.Image))
        onNodeWithText("No results").assert(isHeading())
        onNode(hasText("Yearly plan")).assertIsSelected()
        onNodeWithText("Monthly plan")
            .assert(hasRole(Role.Button))
            .assert(SemanticsMatcher("pressable card does not merge heading") { SemanticsProperties.Heading !in it.config })
        onNodeWithText("Offline cache").assertIsNotEnabled()
        onNodeWithText("Account").assert(hasRole(Role.Button)).assertIsSelected()
        onNodeWithText("Details")
            .assert(hasRole(Role.Button))
            .assert(hasAction("Expand", SemanticsActions.Expand))
        onNodeWithContentDescription("Volume").assertIsNotEnabled()
    }

    @Test
    fun overlaysManageFocusSemanticsAndMultiSelectDoesNotJumpFocus() = runComposeUiTest {
        var popoverOpen by mutableStateOf(false)
        var dialogOpen by mutableStateOf(false)
        var selectedSet by mutableStateOf(setOf("a"))
        var comboValue by mutableStateOf<String?>("seoul")
        var toastOpen by mutableStateOf(true)
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Column {
                    Popover(
                        title = "Share link",
                        open = popoverOpen,
                        onOpenChange = { popoverOpen = it },
                        trigger = { open -> Button("Share", onClick = open) },
                    ) {
                        Text("Anyone with the link can view.")
                    }
                    Dialog(
                        open = dialogOpen,
                        onClose = { dialogOpen = false },
                        title = "Delete project?",
                        description = "This cannot be undone.",
                    )
                    Select(
                        label = "Tags",
                        options = listOf(SelectOption("a", "Alpha"), SelectOption("b", "Beta")),
                        values = selectedSet,
                        onValuesChange = { selectedSet = it },
                        error = "Pick at least one.",
                    )
                    Combobox(
                        label = "City",
                        options = listOf(SelectOption("seoul", "Seoul"), SelectOption("osaka", "Osaka")),
                        value = comboValue,
                        onValueChange = { comboValue = it },
                    )
                    DatePicker(
                        label = "Start date",
                        value = LocalDate(2026, 3, 14),
                        onValueChange = {},
                        error = "Date required.",
                    )
                    Toast(open = toastOpen, message = "Link copied", onClose = { toastOpen = false }, duration = 0)
                }
            }
        }

        // Toast exposes polite live region.
        onNode(hasText("Link copied") and hasLiveRegion(LiveRegionMode.Polite)).assertIsDisplayed()

        // Popover moves focus inside on open, exposes dismiss action, and restores focus to trigger on close.
        onNodeWithText("Share").performClick()
        waitForIdle()
        onNode(SemanticsMatcher.expectValue(SemanticsProperties.PaneTitle, "Share link"))
            .assert(hasAction("Dismiss", SemanticsActions.Dismiss))
            .assertIsFocused()
        onNodeWithContentDescription(ResolvedLabels.English.close).performClick()
        waitForIdle()
        onNodeWithText("Share").assertIsFocused()

        // Dialog exposes dismiss action and moves focus inside on open.
        dialogOpen = true
        waitForIdle()
        onNode(SemanticsMatcher.expectValue(SemanticsProperties.PaneTitle, "Delete project?"))
            .assert(hasAction("Dismiss", SemanticsActions.Dismiss))
            .assertIsFocused()
        dialogOpen = false
        waitForIdle()

        // Multi-select Select exposes DropdownList + error + Expand/Collapse and keeps focus on toggled option.
        onNodeWithContentDescription("Tags")
            .assert(hasRole(Role.DropdownList))
            .assert(hasError("Pick at least one."))
            .assert(hasAction("Expand", SemanticsActions.Expand))
            .performClick()
        waitForIdle()
        onNodeWithContentDescription("Tags").assert(hasAction("Collapse", SemanticsActions.Collapse))
        onNodeWithText("Beta").assert(hasRole(Role.Checkbox)).performClick()
        waitForIdle()
        assertTrue("b" in selectedSet)
        onNodeWithText("Beta").assert(hasToggleableState(ToggleableState.On))
        // Toggling Beta must NOT have jumped focus back to Alpha.
        onNodeWithText("Alpha").assert(SemanticsMatcher("not focused") { SemanticsProperties.Focused !in it.config || it.config[SemanticsProperties.Focused] == false })
        // Escape closes the multi-select popup and restores focus to the trigger.
        onNodeWithText("Beta").performKeyInput { pressKey(Key.Escape) }
        waitForIdle()
        onNodeWithContentDescription("Tags")
            .assert(hasAction("Expand", SemanticsActions.Expand))
            .assertIsFocused()

        // Combobox exposes DropdownList, switches Expand -> Collapse when open, and updates stateDescription on arrows.
        onNodeWithContentDescription("City")
            .assert(hasRole(Role.DropdownList))
            .assert(hasAction("Expand", SemanticsActions.Expand))
            .performClick()
            .performKeyInput { pressKey(Key.DirectionDown) }
        waitForIdle()
        onNodeWithContentDescription("City")
            .assert(hasAction("Collapse", SemanticsActions.Collapse))
            .assert(hasStateDescription("Seoul"))

        // DatePicker trigger exposes error and expand action.
        onNode(hasContentDescription("Start date", substring = true))
            .assert(hasRole(Role.Button))
            .assert(hasError("Date required."))
            .assert(hasAction("Expand", SemanticsActions.Expand))
    }

    @Test
    fun numberFieldAndPinInputExposeFieldSemanticsAndKeyboardStepping() = runComposeUiTest {
        var quantity by mutableStateOf<Double?>(2.0)
        var code by mutableStateOf("04")
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Column {
                    NumberField(
                        label = "Quantity",
                        value = quantity,
                        onValueChange = { quantity = it },
                        min = 1.0,
                        max = 3.0,
                        step = 1.0,
                        error = "Check stock",
                    )
                    NumberField(
                        label = "Locked amount",
                        value = 5.0,
                        onValueChange = {},
                        enabled = false,
                    )
                    PinInput(
                        label = "Verification code",
                        value = code,
                        onValueChange = { code = it },
                        length = 4,
                        mask = true,
                        otp = true,
                        error = "Code expired",
                    )
                    PinInput(
                        label = "Locked code",
                        value = "1234",
                        onValueChange = {},
                        enabled = false,
                    )
                }
            }
        }

        // NumberField exposes error, step buttons, and supports desktop Up/Down arrow stepping.
        onNodeWithContentDescription("Quantity")
            .assert(hasError("Check stock"))
            .performClick()
            .performKeyInput { pressKey(Key.DirectionUp) }
        waitForIdle()
        assertEquals(3.0, quantity)
        onAllNodesWithText("Check stock").assertCountEquals(1)
        // At max bound, Increase is disabled while Decrease remains enabled.
        onNode(hasContentDescription(ResolvedLabels.English.increment) and SemanticsMatcher("enabled") { SemanticsProperties.Disabled !in it.config })
            .assertDoesNotExist()
        onNodeWithContentDescription("Quantity").performKeyInput {
            pressKey(Key.DirectionDown)
            pressKey(Key.DirectionDown)
        }
        waitForIdle()
        assertEquals(1.0, quantity)
        onNodeWithContentDescription("Locked amount").assertIsNotEnabled()

        // PinInput exposes OTP autofill content type, password semantics, error, and disabled state.
        onNodeWithContentDescription("Verification code")
            .assert(hasError("Code expired"))
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.ContentType, ContentType.SmsOtpCode))
            .assert(SemanticsMatcher("is password") { SemanticsProperties.Password in it.config })
        onNodeWithContentDescription("Locked code").assertIsNotEnabled()
    }

    @Test
    fun checkboxGroupStepsAndToggleGroupExposeCollectionsAndKeyboardNavigation() = runComposeUiTest {
        var checked by mutableStateOf(listOf("a"))
        var toggled by mutableStateOf(listOf("bold"))
        var currentStep by mutableStateOf("account")
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Column {
                    CheckboxGroup(
                        label = "Notifications",
                        options = listOf(
                            CheckboxOption("a", "Email"),
                            CheckboxOption("b", "SMS", disabled = true),
                        ),
                        values = checked,
                        onValuesChange = { checked = it },
                        error = "Pick at least one channel",
                    )
                    Steps(
                        steps = listOf(
                            StepItem("account", "Account"),
                            StepItem("billing", "Billing", error = "Card declined"),
                            StepItem("review", "Review", disabled = true),
                        ),
                        value = currentStep,
                        onValueChange = { currentStep = it },
                        label = "Onboarding",
                    )
                    ToggleGroup(
                        label = "Text formatting",
                        options = listOf(
                            ToggleGroupOption("bold", "Bold"),
                            ToggleGroupOption("italic", "Italic"),
                            ToggleGroupOption("code", "Code", disabled = true),
                        ),
                        values = toggled,
                        onValuesChange = { toggled = it },
                        multiple = true,
                    )
                }
            }
        }

        // CheckboxGroup exposes collection semantics, group error, and per-option toggle/disabled states.
        onNodeWithContentDescription("Notifications")
            .assert(hasCollectionInfo(rowCount = 2, columnCount = 1))
            .assert(hasError("Pick at least one channel"))
        onNodeWithText("Email")
            .assert(hasRole(Role.Checkbox))
            .assert(hasToggleableState(ToggleableState.On))
        onNodeWithText("SMS")
            .assert(hasRole(Role.Checkbox))
            .assert(hasToggleableState(ToggleableState.Off))
            .assertIsNotEnabled()

        // Steps exposes collection info, selected current step, per-step error, and disabled step.
        onNodeWithContentDescription("Onboarding")
            .assert(hasCollectionInfo(rowCount = 1, columnCount = 3))
        onNodeWithText("Account")
            .assert(hasRole(Role.Button))
            .assertIsSelected()
        onNodeWithText("Billing")
            .assert(hasRole(Role.Button))
            .assert(hasError("Card declined"))
        onNodeWithText("Review")
            .assert(hasRole(Role.Button))
            .assertIsNotEnabled()

        // ToggleGroup exposes collection info, button toggle states, disabled option, and arrow focus movement.
        onNodeWithContentDescription("Text formatting")
            .assert(hasCollectionInfo(rowCount = 1, columnCount = 3))
        onNodeWithText("Bold")
            .assert(hasRole(Role.Button))
            .assert(hasToggleableState(ToggleableState.On))
            .performSemanticsAction(SemanticsActions.RequestFocus)
            .performKeyInput { pressKey(Key.DirectionRight) }
        waitForIdle()
        onNodeWithText("Italic")
            .assert(hasRole(Role.Button))
            .assert(hasToggleableState(ToggleableState.Off))
            .assertIsFocused()
        onNodeWithText("Code")
            .assert(hasRole(Role.Button))
            .assertIsNotEnabled()
    }

    @Test
    fun fileUploadProgressRingNavigationRailRatingAndCarouselExposeSemantics() = runComposeUiTest {
        var destination by mutableStateOf("home")
        var rating by mutableStateOf(2.5f)
        var slide by mutableStateOf(0)
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Column {
                    FileUpload(
                        label = "Attachments",
                        files = listOf(UploadFile("spec.pdf", 2048, "application/pdf")),
                        onFilesChange = {},
                        error = "File too large",
                    )
                    ProgressRing(
                        value = 0.65f,
                        label = "Sync progress",
                        showValue = true,
                    )
                    NavigationRail(
                        items = listOf(
                            NavigationRailItem("home", "Home") { Icon(IconName.Search) },
                            NavigationRailItem("settings", "Settings") { Icon(IconName.Settings) },
                        ),
                        selected = destination,
                        onSelect = { destination = it },
                        label = "Primary rail",
                    )
                    Rating(
                        label = "Satisfaction",
                        value = rating,
                        onValueChange = { rating = it },
                        allowHalf = true,
                    )
                    Rating(
                        label = "Locked rating",
                        value = 4.0f,
                        onValueChange = {},
                        enabled = false,
                    )
                    Carousel(
                        items = listOf(
                            CarouselItem("s1", "First slide") { Text("Slide 1") },
                            CarouselItem("s2", "Second slide") { Text("Slide 2") },
                        ),
                        index = slide,
                        onIndexChange = { slide = it },
                        label = "Highlights",
                    )
                }
            }
        }

        // FileUpload exposes group label, error, assertive live region, file collection, and remove button.
        onNodeWithContentDescription("Attachments")
            .assert(hasError("File too large"))
        onNode(hasText("File too large") and hasLiveRegion(LiveRegionMode.Assertive)).assertIsDisplayed()
        onNodeWithContentDescription("Remove spec.pdf").assert(hasRole(Role.Button))

        // ProgressRing exposes range info and percentage stateDescription without duplicate inner text.
        onNodeWithContentDescription("Sync progress")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo(0.65f, 0f..1f)))
            .assert(hasStateDescription("65%"))
        onAllNodesWithText("65%").assertCountEquals(0)

        // NavigationRail exposes collection info, tab roles/selection, and vertical arrow navigation.
        onNodeWithContentDescription("Primary rail")
            .assert(hasCollectionInfo(rowCount = 2, columnCount = 1))
        onNodeWithText("Home")
            .assert(hasRole(Role.Tab))
            .assertIsSelected()
            .assert(hasCollectionItemInfo(rowIndex = 0, columnIndex = 0))
            .performSemanticsAction(SemanticsActions.RequestFocus)
            .performKeyInput { pressKey(Key.DirectionDown) }
        waitForIdle()
        onNodeWithText("Settings")
            .assert(hasRole(Role.Tab))
            .assertIsFocused()

        // Rating announces half-star values, supports keyboard arrows, and exposes disabled state.
        onNodeWithContentDescription("Satisfaction")
            .assert(hasStateDescription("2.5 / 5"))
            .performClick()
            .performKeyInput { pressKey(Key.DirectionRight) }
        waitForIdle()
        assertEquals(3.0f, rating)
        onNodeWithContentDescription("Locked rating").assertIsNotEnabled()

        // Carousel exposes container label, previous/next button states, and selected slide indicator.
        onNodeWithContentDescription("Highlights").assertIsDisplayed()
        onNodeWithContentDescription(ResolvedLabels.English.previousSlide)
            .assert(hasRole(Role.Button))
            .assertIsNotEnabled()
        onNodeWithContentDescription(ResolvedLabels.English.nextSlide)
            .assert(hasRole(Role.Button))
            .assertIsEnabled()
        onNode(hasContentDescription("First slide") and hasRole(Role.Button)).assertIsSelected()
        onNode(hasContentDescription("Second slide") and hasRole(Role.Button)).assertIsNotSelected()
    }
}
