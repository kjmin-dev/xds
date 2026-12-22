package acme.ui

import acme.tokens.Border
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

/**
 * Adaptive application shell composing top bar, sidebar or navigation rail, tab bar, drawer,
 * and safe-area main content region.
 */
@Composable
fun AppShell(
    modifier: Modifier = Modifier,
    title: String? = null,
    topBar: (@Composable () -> Unit)? = null,
    sidebar: (@Composable () -> Unit)? = null,
    navigationRail: (@Composable () -> Unit)? = null,
    tabBar: (@Composable () -> Unit)? = null,
    drawer: (@Composable () -> Unit)? = null,
    drawerOpen: Boolean = false,
    onDrawerOpenChange: ((Boolean) -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    val colors = LocalColors.current
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(colors.backgroundBase)
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .then(
                if (title != null) {
                    Modifier.semantics { contentDescription = title }
                } else {
                    Modifier
                },
            ),
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            if (topBar != null) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(Border.widthThin, colors.borderDefault),
                ) {
                    topBar()
                }
            } else if (title != null) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(colors.backgroundSurface)
                        .padding(horizontal = Space.s4, vertical = Space.s3),
                ) {
                    Text(title, style = Typography.title, tone = TextTone.Primary)
                }
            }

            Row(modifier = Modifier.weight(1f).fillMaxWidth()) {
                if (navigationRail != null) {
                    Box(modifier = Modifier.fillMaxHeight()) {
                        navigationRail()
                    }
                }
                if (sidebar != null) {
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .widthIn(max = 280.dp)
                            .background(colors.backgroundSurface),
                    ) {
                        sidebar()
                    }
                }
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .padding(Space.s4),
                ) {
                    content()
                }
            }

            if (tabBar != null) {
                Box(modifier = Modifier.fillMaxWidth()) {
                    tabBar()
                }
            }
        }

        if (drawerOpen && drawer != null) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(colors.scrim)
                    .clickable { onDrawerOpenChange?.invoke(false) },
            ) {
                Box(
                    modifier = Modifier
                        .align(Alignment.CenterStart)
                        .fillMaxHeight()
                        .widthIn(min = 240.dp, max = 320.dp)
                        .background(colors.backgroundSurface)
                        .padding(Space.s4),
                ) {
                    drawer()
                }
            }
        }
    }
}
