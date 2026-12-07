package acme.ui

import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.v2.runComposeUiTest
import javax.accessibility.Accessible
import javax.accessibility.AccessibleContext
import javax.accessibility.AccessibleRole
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue
import kotlinx.datetime.LocalDate

/**
 * Verifies what Compose Multiplatform's JVM AWT accessibility bridge (`ComposeAccessible` ->
 * `javax.accessibility.AccessibleContext`) actually exposes to OS screen readers (macOS VoiceOver,
 * Windows NVDA via Java Access Bridge, Linux Orca via ATK) — catching properties dropped between
 * Compose's internal semantics tree and AWT.
 */
@OptIn(ExperimentalTestApi::class)
class JvmAccessibleBridgeTest {
    private fun SemanticsNode.toAwtAccessibleContext(): AccessibleContext {
        val accessibleClass = Class.forName("androidx.compose.ui.platform.a11y.ComposeAccessible")
        val ctor = accessibleClass.declaredConstructors.first { it.parameterCount == 2 }
        ctor.isAccessible = true
        val accessible = ctor.newInstance(this, null) as Accessible
        return accessible.accessibleContext
    }

    @Test
    fun fieldsGroupsAndPickersForwardStateAndErrorToAwtAccessibleName() = runComposeUiTest {
        var comboValue by mutableStateOf<String?>("seoul")
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Column {
                    TextField(
                        label = "Email",
                        value = "bad",
                        onValueChange = {},
                        error = "Enter a valid address.",
                    )
                    NumberField(
                        label = "Quantity",
                        value = 2.0,
                        onValueChange = {},
                        error = "Check stock",
                    )
                    PinInput(
                        label = "Verification code",
                        value = "04",
                        onValueChange = {},
                        length = 4,
                        error = "Code expired",
                    )
                    Select(
                        label = "Tags",
                        options = listOf(SelectOption("a", "Alpha"), SelectOption("b", "Beta")),
                        values = setOf("a"),
                        onValuesChange = {},
                        error = "Pick at least one.",
                    )
                    DatePicker(
                        label = "Start date",
                        value = LocalDate(2026, 3, 14),
                        onValueChange = {},
                        error = "Date required.",
                    )
                    Combobox(
                        label = "City",
                        options = listOf(SelectOption("seoul", "Seoul"), SelectOption("osaka", "Osaka")),
                        value = comboValue,
                        onValueChange = { comboValue = it },
                    )
                    RadioGroup(
                        label = "Delivery",
                        options = listOf(RadioOption("a", "Standard"), RadioOption("b", "Express")),
                        value = "a",
                        onValueChange = {},
                        error = "Choose a speed.",
                    )
                    CheckboxGroup(
                        label = "Notifications",
                        options = listOf(CheckboxOption("a", "Email"), CheckboxOption("b", "SMS")),
                        values = listOf("a"),
                        onValuesChange = {},
                        error = "Pick at least one channel",
                    )
                    FileUpload(
                        label = "Attachments",
                        files = emptyList(),
                        onFilesChange = {},
                        error = "File too large",
                    )
                    ColorPicker(
                        label = "Accent",
                        value = "#3366CC",
                        onValueChange = {},
                        error = "Pick a darker shade",
                    )
                }
            }
        }

        val email = onNodeWithContentDescription("Email").fetchSemanticsNode().toAwtAccessibleContext()
        assertEquals(AccessibleRole.TEXT, email.accessibleRole)
        assertTrue(email.accessibleName.contains("Email"), "expected Email in ${email.accessibleName}")
        assertTrue(email.accessibleName.contains("Enter a valid address."), "expected error in ${email.accessibleName}")

        val qty = onNodeWithContentDescription("Quantity").fetchSemanticsNode().toAwtAccessibleContext()
        assertTrue(qty.accessibleName.contains("Quantity") && qty.accessibleName.contains("Check stock"))

        val pin = onNodeWithContentDescription("Verification code").fetchSemanticsNode().toAwtAccessibleContext()
        assertTrue(pin.accessibleName.contains("Verification code") && pin.accessibleName.contains("Code expired"))

        val select = onNodeWithContentDescription("Tags").fetchSemanticsNode().toAwtAccessibleContext()
        assertTrue(
            select.accessibleName.contains("Tags") &&
                select.accessibleName.contains("Alpha") &&
                select.accessibleName.contains("Pick at least one."),
            "Select AWT name missing state/error: ${select.accessibleName}",
        )

        val datePicker = onNodeWithContentDescription("Start date").fetchSemanticsNode().toAwtAccessibleContext()
        assertTrue(
            datePicker.accessibleName.contains("Start date") &&
                datePicker.accessibleName.contains("2026") &&
                datePicker.accessibleName.contains("Date required."),
            "DatePicker AWT name missing date/error: ${datePicker.accessibleName}",
        )

        onNodeWithContentDescription("City")
            .performClick()
            .performKeyInput {
                pressKey(Key.DirectionDown)
                pressKey(Key.DirectionDown)
            }
        waitForIdle()
        val combobox = onNodeWithContentDescription("City").fetchSemanticsNode().toAwtAccessibleContext()
        assertTrue(
            combobox.accessibleName.contains("City") && combobox.accessibleName.contains("Osaka"),
            "Combobox AWT name should announce highlighted option: ${combobox.accessibleName}",
        )

        val radio = onNodeWithContentDescription("Delivery").fetchSemanticsNode().toAwtAccessibleContext()
        assertTrue(radio.accessibleName.contains("Delivery") && radio.accessibleName.contains("Choose a speed."))

        val checkboxes = onNodeWithContentDescription("Notifications").fetchSemanticsNode().toAwtAccessibleContext()
        assertTrue(
            checkboxes.accessibleName.contains("Notifications") &&
                checkboxes.accessibleName.contains("Pick at least one channel"),
        )

        val upload = onNodeWithContentDescription("Attachments").fetchSemanticsNode().toAwtAccessibleContext()
        assertTrue(upload.accessibleName.contains("Attachments") && upload.accessibleName.contains("File too large"))

        val color = onNodeWithContentDescription("Accent").fetchSemanticsNode().toAwtAccessibleContext()
        assertTrue(
            color.accessibleName.contains("Accent") &&
                color.accessibleName.contains("#3366CC") &&
                color.accessibleName.contains("Pick a darker shade"),
            "ColorPicker AWT name missing hex/error: ${color.accessibleName}",
        )
    }

    @Test
    fun tableRatingProgressRingSliderAndStepsExposeStateToAwt() = runComposeUiTest {
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Column {
                    Table(
                        label = "Files",
                        columns = listOf(TableColumn("name", "Name", sortable = true)),
                        rows = listOf(TableRow("1", listOf("Brief.pdf"))),
                        sort = TableSort("name", SortDirection.Ascending),
                    )
                    Rating(label = "Satisfaction", value = 2.5f, allowHalf = true, onValueChange = {})
                    ProgressRing(value = 0.65f, label = "Sync progress", showValue = true)
                    Slider(value = 40f, onValueChange = {}, label = "Volume")
                    Steps(
                        steps = listOf(
                            StepItem("account", "Account"),
                            StepItem("billing", "Billing", error = "Card declined"),
                        ),
                        value = "account",
                        onValueChange = {},
                        label = "Onboarding",
                    )
                }
            }
        }

        val header = onNodeWithContentDescription("Name").fetchSemanticsNode().toAwtAccessibleContext()
        assertEquals(AccessibleRole.PUSH_BUTTON, header.accessibleRole)
        assertTrue(
            header.accessibleName.contains("Name") &&
                header.accessibleName.contains(ResolvedLabels.English.sortedAscending),
            "Table header AWT name missing sort direction: ${header.accessibleName}",
        )

        val rating = onNodeWithContentDescription("Satisfaction").fetchSemanticsNode().toAwtAccessibleContext()
        assertTrue(
            rating.accessibleName.contains("Satisfaction") && rating.accessibleName.contains("2.5 / 5"),
            "Rating AWT name missing star value: ${rating.accessibleName}",
        )

        val ring = onNodeWithContentDescription("Sync progress").fetchSemanticsNode().toAwtAccessibleContext()
        assertTrue(
            ring.accessibleName.contains("Sync progress") && ring.accessibleName.contains("65%"),
            "ProgressRing AWT name missing percentage: ${ring.accessibleName}",
        )

        val slider = onNodeWithContentDescription("Volume").fetchSemanticsNode().toAwtAccessibleContext()
        assertTrue(
            slider.accessibleName.contains("Volume") && slider.accessibleName.contains("40"),
            "Slider AWT name missing formatted value: ${slider.accessibleName}",
        )

        val step = onNodeWithText("Billing").fetchSemanticsNode().toAwtAccessibleContext()
        assertTrue(
            step.accessibleName.contains("Billing") && step.accessibleName.contains("Card declined"),
            "Errored Step AWT name missing error text: ${step.accessibleName}",
        )
    }

    @Test
    fun dialogAndPopoverFocusedContainersExposeNonNullAwtName() = runComposeUiTest {
        var dialogOpen by mutableStateOf(false)
        var popoverOpen by mutableStateOf(false)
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
                }
            }
        }

        popoverOpen = true
        waitForIdle()
        val popoverRoot = onNode(SemanticsMatcher.expectValue(SemanticsProperties.PaneTitle, "Share link"))
            .fetchSemanticsNode()
            .toAwtAccessibleContext()
        assertNotNull(popoverRoot.accessibleName)
        assertEquals("Share link", popoverRoot.accessibleName)
        popoverOpen = false
        waitForIdle()

        dialogOpen = true
        waitForIdle()
        val dialogRoot = onNode(SemanticsMatcher.expectValue(SemanticsProperties.PaneTitle, "Delete project?"))
            .fetchSemanticsNode()
            .toAwtAccessibleContext()
        assertNotNull(dialogRoot.accessibleName)
        assertEquals("Delete project?", dialogRoot.accessibleName)
    }

    @Test
    fun unlabeledTrailingSwitchWithContentDescriptionExposesAwtName() = runComposeUiTest {
        setContent {
            AcmeTheme(Mode.Light, Input.Pointer) {
                Card(flush = true) {
                    ListRow(
                        title = "Notifications",
                        description = "Sign-in codes and weekly reports.",
                        trailing = {
                            Switch(
                                checked = true,
                                onCheckedChange = {},
                                modifier = Modifier.semantics { contentDescription = "Notifications" },
                            )
                        },
                    )
                }
            }
        }

        val toggle = onNodeWithContentDescription("Notifications").fetchSemanticsNode().toAwtAccessibleContext()
        assertEquals(AccessibleRole.CHECK_BOX, toggle.accessibleRole)
        assertEquals("Notifications", toggle.accessibleName)
    }
}
