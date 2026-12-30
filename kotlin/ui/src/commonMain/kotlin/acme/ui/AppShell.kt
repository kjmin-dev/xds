package acme.ui

import acme.tokens.Border
import acme.tokens.IconName
import acme.tokens.Motion
import acme.tokens.Shadow
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.dismiss
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.constrainWidth
import androidx.compose.ui.unit.dp

/**
 * How an [AppShell] lays itself out: by its own width with [Auto], or as one of the others
 * whatever its width is.
 */
enum class AppShellSizeClass {
    Auto,
    Compact,
    Medium,
    Expanded;

    companion object {
        /** The size class of a shell [width] wide. */
        fun of(width: Dp): AppShellSizeClass = when {
            width < 600.dp -> Compact
            width < 840.dp -> Medium
            else -> Expanded
        }
    }
}

/**
 * Adaptive application shell. By its own width it shows the top bar with the [tabBar] (compact,
 * under 600), the [navigationRail] (medium, under 840) or the [sidebar] (expanded) beside the
 * main content, inside the screen's safe area. A medium shell without a rail shows the sidebar,
 * and an expanded one without a sidebar the rail. The content keeps its state as that changes.
 *
 * @param title The header without a [topBar], and the name of the main content.
 * @param drawer Opens over the shell while [drawerOpen]: it takes the focus, and a press outside,
 *   Escape and Back ask to close it. A compact shell without a [tabBar] and a drawer of its own
 *   has its [sidebar] there.
 * @param onDrawerOpenChange Called when the person asks to open the drawer from the shell's own
 *   header, or to close it.
 * @param onSizeClassChange Called with the size class the shell has, as it is first laid out and
 *   each time it changes. Never with [AppShellSizeClass.Auto].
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
    sizeClass: AppShellSizeClass = AppShellSizeClass.Auto,
    onDrawerOpenChange: ((Boolean) -> Unit)? = null,
    onSizeClassChange: ((AppShellSizeClass) -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    val colors = LocalColors.current
    val navigation = LocalLabels.current.navigation
    BoxWithConstraints(modifier.fillMaxSize().background(colors.backgroundBase)) {
        val size = if (sizeClass == AppShellSizeClass.Auto) AppShellSizeClass.of(maxWidth) else sizeClass
        val report by rememberUpdatedState(onSizeClassChange)
        LaunchedEffect(size) { report?.invoke(size) }

        val compact = size == AppShellSizeClass.Compact
        val showsSidebar = !compact && sidebar != null && (size == AppShellSizeClass.Expanded || navigationRail == null)
        val showsRail = !compact && !showsSidebar && navigationRail != null
        // An app that has only a tab bar is not left without its navigation.
        val showsTabBar = tabBar != null && !showsSidebar && !showsRail
        val inDrawer = drawer ?: sidebar.takeIf { compact && tabBar == null }

        Column(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing)) {
            if (topBar != null) {
                topBar()
            } else if (title != null) {
                ShellHeader(title, onMenu = onDrawerOpenChange?.takeIf { inDrawer != null }?.let { open -> { open(true) } })
            }
            Row(Modifier.weight(1f).fillMaxWidth()) {
                if (showsRail) {
                    Box(Modifier.fillMaxHeight().landmark(navigation)) { navigationRail() }
                }
                if (showsSidebar) {
                    Row(Modifier.fillMaxHeight().landmark(navigation)) {
                        val slot = remember { ShellSlot() }
                        Box(Modifier.sidebarWidth(slot).fillMaxHeight().background(colors.backgroundSurface)) {
                            CompositionLocalProvider(LocalShellSlot provides slot, content = sidebar)
                        }
                        Box(Modifier.width(Border.widthThin).fillMaxHeight().background(colors.borderDefault))
                    }
                }
                Box(Modifier.weight(1f).fillMaxHeight().landmark(title).padding(Space.s4)) { content() }
            }
            if (showsTabBar) {
                Box(Modifier.fillMaxWidth().landmark(navigation)) { tabBar() }
            }
        }

        val close = { onDrawerOpenChange?.invoke(false) ?: Unit }
        ModalPanel(drawerOpen && inDrawer != null, onDismiss = close, duration = Motion.durationSlow) { shown, focus ->
            ShellDrawer(navigation, close, shown, focus) {
                val slot = remember { ShellSlot(drawer = true) }
                CompositionLocalProvider(LocalShellSlot provides slot) { inDrawer?.invoke() }
            }
        }
    }
}

/** The width of a sidebar, whatever an app lays out in it, or of the rail a [Sidebar] collapses to. */
@Composable
private fun Modifier.sidebarWidth(slot: ShellSlot): Modifier {
    val sizes = LocalSizes.current
    return layout { measurable, constraints ->
        val width = constraints.constrainWidth((if (slot.collapsed) sizes.sidebarRail else sizes.sidebar).roundToPx())
        val placeable = measurable.measure(constraints.copy(minWidth = width, maxWidth = width))
        layout(width, placeable.height) { placeable.place(0, 0) }
    }
}

/** A part of the shell a screen reader goes through as a whole. Compose has no landmarks. */
private fun Modifier.landmark(name: String?) = semantics {
    if (name != null) contentDescription = name
    isTraversalGroup = true
}

@Composable
private fun ShellHeader(title: String, onMenu: (() -> Unit)?) {
    val colors = LocalColors.current
    Column(Modifier.fillMaxWidth().background(colors.backgroundSurface)) {
        Row(
            modifier = Modifier.fillMaxWidth().heightIn(min = LocalSizes.current.bar).padding(horizontal = Space.s4),
            horizontalArrangement = Arrangement.spacedBy(Space.s2),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            // An app's own top bar has what opens its drawer; this header is the shell's.
            if (onMenu != null) {
                IconButton(
                    icon = IconName.Menu,
                    label = LocalLabels.current.navigation,
                    onClick = onMenu,
                    variant = ButtonVariant.Ghost,
                    size = ControlSize.Sm,
                )
            }
            Text(title, Modifier.weight(1f), Typography.heading, TextTone.Primary, heading = true)
        }
        Box(Modifier.fillMaxWidth().height(Border.widthThin).background(colors.borderDefault))
    }
}

@Composable
private fun ShellDrawer(
    name: String,
    onClose: () -> Unit,
    shown: () -> Float,
    focus: FocusRequester,
    content: @Composable () -> Unit,
) {
    val colors = LocalColors.current
    val closeLabel = LocalLabels.current.close
    // It comes in from the side reading starts.
    val side = if (LocalLayoutDirection.current == LayoutDirection.Ltr) -1 else 1
    Box(Modifier.fillMaxSize()) {
        Box(
            Modifier
                .fillMaxSize()
                .graphicsLayer { alpha = shown() }
                .background(colors.scrim)
                .pointerInput(onClose) { detectTapGestures { onClose() } },
        )
        Box(
            Modifier
                // A strip of the page stays in sight, to press on.
                .padding(end = Space.s12)
                .widthIn(max = LocalSizes.current.sidebar)
                .fillMaxSize()
                .graphicsLayer { translationX = side * (1 - shown()) * size.width }
                .shadow(Shadow.overlay, RectangleShape)
                .background(colors.backgroundSurface)
                // Keeps presses on the drawer from reaching the scrim under it.
                .pointerInput(Unit) { detectTapGestures {} }
                .semantics {
                    desktopPaneTitle(name)
                    dismiss(closeLabel) { onClose(); true }
                }
                .focusRequester(focus)
                .focusable()
                .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Vertical + WindowInsetsSides.Start))
                .padding(Space.s4),
        ) {
            content()
        }
    }
}
