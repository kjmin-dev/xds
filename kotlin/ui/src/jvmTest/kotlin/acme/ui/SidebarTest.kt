package acme.ui

import acme.tokens.DefaultTheme
import acme.tokens.IconName
import acme.tokens.Input
import acme.tokens.Mode
import acme.tokens.MotionPreference
import acme.tokens.sizes
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.width
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

@OptIn(ExperimentalTestApi::class)
class SidebarTest {
    private val sections = listOf(
        SidebarSection(listOf(SidebarItem("home", "Home", IconName.House))),
        SidebarSection(
            title = "Library",
            items = listOf(
                SidebarItem("saved", "Saved", IconName.Bookmark, count = 128),
                SidebarItem("people", "People", IconName.Users, count = 3),
            ),
        ),
    )
    private val touch = DefaultTheme.sizes(Input.Touch)

    private fun ComposeUiTest.show(
        direction: LayoutDirection = LayoutDirection.Ltr,
        content: @Composable () -> Unit,
    ) = setContent {
        AcmeTheme(Mode.Light, Input.Touch, motion = MotionPreference.Reduced) {
            CompositionLocalProvider(LocalLayoutDirection provides direction, content = content)
        }
    }

    private val isPlace = SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Button)

    /** What a screen reader says of each place: its name, then its count. */
    private fun ComposeUiTest.places() = onAllNodes(isPlace).fetchSemanticsNodes().map { node ->
        node.config.getOrNull(SemanticsProperties.ContentDescription).orEmpty() +
            node.config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text }
    }

    private fun ComposeUiTest.selected() = onAllNodes(isPlace).fetchSemanticsNodes()
        .count { it.config.getOrNull(SemanticsProperties.Selected) == true }

    // behavior: Sidebar.saysCurrent
    @Test
    fun theCurrentPlaceSaysItIsSelectedAndNoOtherDoes() = runComposeUiTest {
        var place by mutableStateOf("saved")
        val asked = mutableListOf<String>()
        show { Box(Modifier.height(500.dp)) { Sidebar(sections, place, { asked += it }, label = "Main") } }
        assertEquals(listOf(listOf("Home"), listOf("Saved", "99+"), listOf("People", "3")), places())
        onNodeWithText("Saved").assertIsSelected()
        assertEquals(1, selected())
        onNode(SemanticsMatcher.keyIsDefined(SemanticsProperties.Heading)).assertExists()

        // A press asks for a place, and the app decides.
        onNodeWithText("People").performClick()
        assertEquals(listOf("people"), asked)
        onNodeWithText("Saved").assertIsSelected()
        place = "people"
        waitForIdle()
        onNodeWithText("People").assertIsSelected()
        assertEquals(1, selected())
    }

    // behavior: Sidebar.keepsNamesCollapsed
    @Test
    fun aCollapsedSidebarShowsNoWordsAndKeepsTheNameOfEachPlace() = runComposeUiTest {
        show {
            Box(Modifier.height(500.dp)) { Sidebar(sections, "saved", {}, label = "Main", collapsed = true) }
        }
        assertEquals(listOf(listOf("Home"), listOf("Saved"), listOf("People")), places())
        onNodeWithContentDescription("Saved").assertIsSelected()
        for (text in listOf("Home", "Saved", "People", "99+", "Library")) {
            assertEquals(0, onAllNodesWithText(text).fetchSemanticsNodes().size, text)
        }
        assertEquals(touch.sidebarRail, onNodeWithContentDescription("Main").getUnclippedBoundsInRoot().width)
    }

    // behavior: Sidebar.keepsEdgesInView
    @Test
    fun thePlacesScrollUnderAHeaderAndAFooterThatStay() = runComposeUiTest {
        val many = listOf(SidebarSection(List(30) { SidebarItem("$it", "Place $it", IconName.House) }))
        show {
            Box(Modifier.height(400.dp)) {
                Sidebar(many, "0", {}, label = "Main", header = { Text("Acme") }, footer = { Text("Ada") })
            }
        }
        fun edges() = listOf("Acme", "Ada").map { onNodeWithText(it).getUnclippedBoundsInRoot() }
        val before = edges()
        assertTrue(before.last().bottom <= 400.dp, "the footer is in the sidebar")
        onNodeWithText("Place 29").performScrollTo()
        val last = onNodeWithText("Place 29").getUnclippedBoundsInRoot()
        assertTrue(last.bottom <= before.last().top, "the last place is over the footer")
        assertTrue(onNodeWithText("Place 0").getUnclippedBoundsInRoot().bottom < 0.dp, "the first is out of sight")
        assertEquals(before, edges())
    }

    @Composable
    private fun Shell(width: Dp, collapsed: Boolean, drawerOpen: Boolean = false) = Box(Modifier.width(width).height(500.dp)) {
        AppShell(
            sidebar = { Sidebar(sections, "home", {}, label = "Main", collapsed = collapsed) },
            drawerOpen = drawerOpen,
        ) {
            Box(Modifier.fillMaxSize().testTag("page"))
        }
    }

    // behavior: Sidebar.fitsShell
    @Test
    fun theSlotOfAShellIsAsWideAsTheSidebarInIt() {
        for (direction in LayoutDirection.entries) runComposeUiTest {
            var collapsed by mutableStateOf(false)
            show(direction) { Shell(900.dp, collapsed) }
            fun widths(): Pair<Dp, Dp> {
                val page = onNodeWithTag("page").getUnclippedBoundsInRoot()
                val taken = 900.dp - page.width - DefaultTheme.space.s4 * 2 - DefaultTheme.border.widthThin
                return onNodeWithContentDescription("Main").getUnclippedBoundsInRoot().width to taken
            }
            assertEquals(touch.sidebar to touch.sidebar, widths())
            collapsed = true
            waitForIdle()
            assertEquals(touch.sidebarRail to touch.sidebarRail, widths())
            collapsed = false
            waitForIdle()
            assertEquals(touch.sidebar to touch.sidebar, widths())
        }
    }

    @Test
    fun inTheDrawerOfACompactShellItFillsTheDrawer() = runComposeUiTest {
        show { Shell(390.dp, collapsed = false, drawerOpen = true) }
        waitForIdle()
        val inside = onNodeWithContentDescription("Main").getUnclippedBoundsInRoot()
        assertEquals(touch.sidebar - DefaultTheme.space.s4 * 2, inside.width)
        val place = onNodeWithText("Home").getUnclippedBoundsInRoot()
        assertEquals(inside.width, place.width)
    }

    @Test
    fun everyPlaceIsAsHighAsTheSmallestTarget() {
        for (collapsed in listOf(false, true)) runComposeUiTest {
            show { Box(Modifier.height(500.dp)) { Sidebar(sections, "home", {}, label = "Main", collapsed = collapsed) } }
            for (node in onAllNodes(isPlace).fetchSemanticsNodes()) {
                assertTrue(node.size.height >= with(density) { touch.targetMin.roundToPx() })
            }
        }
    }
}
