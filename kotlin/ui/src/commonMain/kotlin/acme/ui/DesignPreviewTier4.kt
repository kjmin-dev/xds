package acme.ui

import acme.tokens.IconName
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import kotlinx.coroutines.delay

@Composable
internal fun Tier4ComponentsSection(open: PreviewOverlay? = null) {
    val colors = LocalColors.current
    var fabOpen by remember { mutableStateOf(false) }
    var wizardStep by remember { mutableStateOf(0) }
    var lightboxOpen by remember { mutableStateOf(open == PreviewOverlay.Lightbox) }
    var lightboxIndex by remember { mutableStateOf(0) }
    var nativeValue by remember { mutableStateOf<String?>("kr") }
    var refreshing by remember { mutableStateOf(false) }
    var sortableIds by remember { mutableStateOf(listOf("1", "2", "3", "4")) }
    var spoilerExpanded by remember { mutableStateOf(false) }
    var tourOpen by remember { mutableStateOf(open == PreviewOverlay.Tour) }
    var drawerOpen by remember { mutableStateOf(open == PreviewOverlay.Drawer) }
    var shellSize by remember { mutableStateOf(AppShellSizeClass.Compact) }
    var refreshes by remember { mutableStateOf(0) }
    var tourStep by remember { mutableStateOf(0) }
    var wheelValue by remember { mutableStateOf("md") }

    val sortableLookup = remember {
        mapOf(
            "1" to SortableListItem("1", "Design tokens", "Single source of truth"),
            "2" to SortableListItem("2", "Component contract", "11 client targets"),
            "3" to SortableListItem("3", "Release", "Always third", disabled = true),
            "4" to SortableListItem("4", "Visual regression", "Light and dark previews"),
        )
    }

    Section("Tier 4 — Layout, Media & Touch") {
        Column(verticalArrangement = Arrangement.spacedBy(Space.s4)) {
            Box(modifier = Modifier.fillMaxWidth().height(Space.s16 * 4)) {
                AppShell(
                    title = "Workspace",
                    sidebar = { ShellLinks() },
                    navigationRail = { Icon(IconName.House, Modifier.padding(Space.s4)) },
                    drawer = { ShellLinks() },
                    drawerOpen = drawerOpen,
                    onDrawerOpenChange = { drawerOpen = it },
                    onSizeClassChange = { shellSize = it },
                ) {
                    Text("Laid out as ${shellSize.name.lowercase()}", style = Typography.body, tone = TextTone.Secondary)
                }
            }
            Box(modifier = Modifier.fillMaxWidth().height(Space.s16 * 4)) {
                AppShell(
                    title = "Medium workspace",
                    navigationRail = { Icon(IconName.House, Modifier.padding(Space.s4)) },
                    sizeClass = AppShellSizeClass.Medium,
                ) {
                    Text("A rail, whatever the width", style = Typography.body, tone = TextTone.Secondary)
                }
            }

            Stack(layout = StackLayout.Horizontal, gap = StackGap.Sm, align = StackAlign.Center) {
                Badge(label = "Stack A", tone = BadgeTone.Neutral)
                Badge(label = "Stack B", tone = BadgeTone.Accent)
                Badge(label = "Stack C", tone = BadgeTone.Success)
            }

            AspectRatio(ratio = AspectRatioValue.Ratio16x9) {
                Box(
                    modifier = Modifier.fillMaxSize().background(colors.backgroundSurface),
                    contentAlignment = Alignment.Center,
                ) {
                    Text("16:9 AspectRatio", style = Typography.label, tone = TextTone.Secondary)
                }
            }

            Spoiler(
                label = "Release notes",
                maxLines = 2,
                expanded = spoilerExpanded,
                onExpandedChange = { spoilerExpanded = it },
            ) {
                Text(
                    "Tier 4 introduces adaptive layout primitives, media viewers, reorderable lists, and touch-first controls including Fab, PullToRefresh, SwipeableRow, and WheelPicker.",
                    style = Typography.body,
                    tone = TextTone.Primary,
                )
            }

            NativeSelect(
                label = "Region",
                options = listOf(
                    NativeSelectOption("us", "United States"),
                    NativeSelectOption("kr", "South Korea"),
                    NativeSelectOption("jp", "Japan"),
                ),
                value = nativeValue,
                placeholder = "Choose region",
                onValueChange = { nativeValue = it },
            )

            WheelPicker(
                label = "Density",
                options = listOf(
                    WheelOption("sm", "Compact"),
                    WheelOption("md", "Comfortable"),
                    WheelOption("lg", "Spacious", disabled = true),
                    WheelOption("xl", "Generous"),
                ),
                value = wheelValue,
                onValueChange = { wheelValue = it },
            )

            SortableList(
                label = "Priority queue",
                items = sortableIds.mapNotNull { sortableLookup[it] },
                onReorder = { sortableIds = it },
            )

            SwipeableRow(
                label = "Inbox message",
                leadingActions = listOf(SwipeAction("pin", "Pin", IconName.Bookmark, SwipeActionTone.Accent)),
                trailingActions = listOf(SwipeAction("delete", "Delete", IconName.X, SwipeActionTone.Danger)),
                onAction = {},
            ) {
                Text("Swipe left or right for actions", style = Typography.body, tone = TextTone.Primary)
            }

            PullToRefresh(
                refreshing = refreshing,
                onRefresh = { refreshing = true },
                modifier = Modifier.height(Space.s16 * 2),
            ) {
                LaunchedEffect(refreshing) {
                    if (refreshing) {
                        delay(1500)
                        refreshes++
                        refreshing = false
                    }
                }
                Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState())) {
                    repeat(6) {
                        Text(
                            "Feed item ${it + 1}, refreshed $refreshes times",
                            Modifier.padding(vertical = Space.s2),
                            style = Typography.body,
                            tone = TextTone.Secondary,
                        )
                    }
                }
            }
            PullToRefresh(refreshing = true, onRefresh = {}, modifier = Modifier.height(Space.s16)) {
                Text("Refreshing", style = Typography.body, tone = TextTone.Secondary)
            }

            FormWizard(
                label = "Onboarding wizard",
                steps = listOf(
                    FormWizardStep("account", "Account", "Profile details"),
                    FormWizardStep("team", "Team", "Invite members", optional = true),
                    FormWizardStep("confirm", "Confirm", "Review settings"),
                ),
                currentStep = wizardStep,
                onStepChange = { wizardStep = it },
                onComplete = { wizardStep = 0 },
            ) {
                Text("Step ${wizardStep + 1} content", style = Typography.body, tone = TextTone.Primary)
            }

            Button(
                label = "Start tour",
                onClick = {
                    tourStep = 0
                    tourOpen = true
                },
                modifier = Modifier.tourTarget("start"),
                variant = ButtonVariant.Secondary,
                size = ControlSize.Sm,
            )
            Tour(
                open = tourOpen,
                steps = listOf(
                    TourStep("t1", "Welcome to XDS", "One token source across every platform.", target = "start"),
                    TourStep("t2", "Theme & Contrast", "Toggle dark mode and more contrast anytime."),
                ),
                currentStep = tourStep,
                onStepChange = { tourStep = it },
                onOpenChange = { tourOpen = it },
            )

            Button(
                label = "Open Lightbox",
                onClick = { lightboxOpen = true },
                variant = ButtonVariant.Secondary,
                size = ControlSize.Sm,
            )
            Lightbox(
                open = lightboxOpen,
                items = listOf(
                    LightboxItem("l1", null, "Placeholder preview", "Sample media item 1"),
                    LightboxItem("l2", null, "Second preview", "Sample media item 2"),
                ),
                index = lightboxIndex,
                onIndexChange = { lightboxIndex = it },
                onOpenChange = { lightboxOpen = it },
            )

            Fab(
                icon = IconName.Plus,
                label = "Open quick actions",
                open = true,
                tone = FabTone.Neutral,
                actions = listOf(FabAction("note", "New note", IconName.FileText), FabAction("other", "Something else")),
                onOpenChange = {},
            )
            Fab(
                icon = IconName.Plus,
                label = "Quick actions",
                open = fabOpen,
                actions = listOf(
                    FabAction("note", "New note", IconName.FileText),
                    FabAction("upload", "Upload", IconName.CloudUpload),
                ),
                onOpenChange = { fabOpen = it },
                onAction = {},
            )
        }
    }
}

@Composable
private fun ShellLinks() {
    Column(Modifier.padding(Space.s4), verticalArrangement = Arrangement.spacedBy(Space.s3)) {
        for (link in listOf("Inbox", "Projects", "Settings")) Text(link, style = Typography.label, tone = TextTone.Primary)
    }
}
