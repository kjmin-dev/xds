package acme.ui

import acme.tokens.Input
import acme.tokens.Mode
import androidx.compose.foundation.layout.width
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.getUnclippedBoundsInRoot
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.v2.runComposeUiTest
import androidx.compose.ui.unit.dp
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

@OptIn(ExperimentalTestApi::class)
class DiffViewTest {
    private val lines = listOf(
        DiffLine(DiffLineType.Removed, "a"),
        DiffLine(DiffLineType.Removed, "b"),
        DiffLine(DiffLineType.Added, "c"),
        DiffLine(DiffLineType.Context, "d"),
        DiffLine(DiffLineType.Added, "e"),
        DiffLine(DiffLineType.Removed, "f"),
    )

    // behavior: DiffView.splitPairsChanges
    @Test
    fun theSplitViewPairsWhatChangedAndKeepsTheRestLevel() {
        assertEquals(
            listOf("a" to "c", "b" to null, "d" to "d", null to "e", "f" to null),
            buildSplitRows(lines).map { (left, right) -> left?.content to right?.content },
        )
        runComposeUiTest {
            setContent {
                AcmeTheme(Mode.Light, Input.Pointer) {
                    DiffView("Change", lines, layout = DiffViewLayout.Split, modifier = Modifier.width(400.dp))
                }
            }
            val removed = onNodeWithText("a").getUnclippedBoundsInRoot()
            val added = onNodeWithText("c").getUnclippedBoundsInRoot()
            assertEquals(removed.top, added.top)
            assertTrue(removed.left < 200.dp && added.left > 200.dp, "$removed and $added")
        }
    }
}
