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
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
internal fun Tier4ComponentsSection() {
    val colors = LocalColors.current
    var fabOpen by remember { mutableStateOf(false) }
    var wizardStep by remember { mutableStateOf(0) }
    var lightboxOpen by remember { mutableStateOf(false) }
    var lightboxIndex by remember { mutableStateOf(0) }
    var nativeValue by remember { mutableStateOf<String?>("kr") }
    var refreshing by remember { mutableStateOf(false) }
    var sortableIds by remember { mutableStateOf(listOf("1", "2", "3")) }
    var spoilerExpanded by remember { mutableStateOf(false) }
    var tourOpen by remember { mutableStateOf(true) }
    var tourStep by remember { mutableStateOf(0) }
    var wheelValue by remember { mutableStateOf("md") }

    val sortableLookup = remember {
        mapOf(
            "1" to SortableListItem("1", "Design tokens", "Single source of truth"),
            "2" to SortableListItem("2", "Component contract", "11 client targets"),
            "3" to SortableListItem("3", "Visual regression", "Light and dark previews"),
        )
    }

    Section("Tier 4 — Layout, Media & Touch") {
        Column(verticalArrangement = Arrangement.spacedBy(Space.s4)) {
            Box(modifier = Modifier.fillMaxWidth().height(160.dp)) {
                AppShell(title = "Workspace") {
                    Text("Adaptive shell main region", style = Typography.body, tone = TextTone.Secondary)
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
                    WheelOption("lg", "Spacious"),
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
                onRefresh = { refreshing = !refreshing },
            ) {
                Text("Pull down to refresh feed", style = Typography.body, tone = TextTone.Secondary)
            }

            FormWizard(
                label = "Onboarding wizard",
                steps = listOf(
                    FormWizardStep("account", "Account", "Profile details"),
                    FormWizardStep("team", "Team", "Invite members"),
                    FormWizardStep("confirm", "Confirm", "Review settings"),
                ),
                currentStep = wizardStep,
                onStepChange = { wizardStep = it },
                onComplete = { wizardStep = 0 },
            ) {
                Text("Step ${wizardStep + 1} content", style = Typography.body, tone = TextTone.Primary)
            }

            Tour(
                open = tourOpen,
                steps = listOf(
                    TourStep("t1", "Welcome to XDS", "One token source across every platform."),
                    TourStep("t2", "Theme & Contrast", "Toggle dark mode and more contrast anytime."),
                ),
                currentStep = tourStep,
                onStepChange = { tourStep = it },
                onOpenChange = { tourOpen = it },
                onComplete = { tourStep = 0 },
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
                    LightboxItem("l1", "", "Placeholder preview", "Sample media item 1"),
                    LightboxItem("l2", "", "Second preview", "Sample media item 2"),
                ),
                index = lightboxIndex,
                onIndexChange = { lightboxIndex = it },
                onOpenChange = { lightboxOpen = it },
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
