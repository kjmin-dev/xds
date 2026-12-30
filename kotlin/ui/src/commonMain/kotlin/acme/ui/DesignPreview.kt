// The design preview: every token and every component in every variant and state. The home
// screen links here; the web app has the same page at `/design`, and the GPUI desktop app opens
// it with `acme --design`.
//
// Each section is in a file of its own beside this one, `DesignPreview<Section>.kt`, with the
// samples only it shows, so that changes to different sections do not meet in one file. This
// file keeps the order the sections are drawn in and what more than one of them uses.

package acme.ui

import acme.tokens.Contrast
import acme.tokens.Mode
import acme.tokens.Space
import acme.tokens.Typography
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.FlowRowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection

/** Shows every token and every component. [onBack] is called by the back mark in its top bar. */
@Composable
fun DesignPreview(
    onBack: () -> Unit,
    extraButtonVariants: List<CustomButtonVariant> = emptyList(),
    locale: String? = null,
    layoutDirection: LayoutDirection? = null,
) = DesignPreview(
    null,
    null,
    false,
    onBack = onBack,
    extraButtonVariants = extraButtonVariants,
    locale = locale,
    layoutDirection = layoutDirection,
)

@Composable
fun DesignPreview(
    section: String?,
    glass: String?,
    autoscroll: Boolean,
    sheet: Boolean = false,
    extraButtonVariants: List<CustomButtonVariant> = emptyList(),
    locale: String? = null,
    layoutDirection: LayoutDirection? = null,
    open: PreviewOverlay? = null,
    contrast: Contrast? = null,
    onBack: () -> Unit,
) {
    DesignPreviewScreen(
        onBack = onBack,
        scrolls = true,
        open = open ?: if (sheet) PreviewOverlay.Sheet else null,
        from = section,
        glass = glass,
        autoscroll = autoscroll,
        extraButtonVariants = extraButtonVariants,
        locale = locale,
        layoutDirection = layoutDirection,
        contrast = contrast,
    )
}

/** What the preview can start with open, so that it can be drawn into an image open. */
enum class PreviewOverlay { Sheet, Menu, Popover, Select, DatePicker, DateRange, Dialog, Toast, Drawer, Lightbox, Tour }

/**
 * The design preview in the form that draws it into an image, as the library's external check
 * and `./gradlew :ui:renderPreview` do. An app shows [DesignPreview] instead.
 *
 * @param scrolls False lays the whole page out at its full height, for drawing it into one image.
 * @param open The sample overlay to start with open, for the same reason.
 * @param from The section to start at, by the key React Native's preview gives it in `?section=`.
 *   The sections above it are left out, so that one can be drawn at the top of a phone's screen.
 */
@Composable
fun DesignPreviewScreen(
    onBack: () -> Unit,
    scrolls: Boolean,
    open: PreviewOverlay?,
    from: String? = null,
    glass: String? = null,
    autoscroll: Boolean = false,
    extraButtonVariants: List<CustomButtonVariant> = emptyList(),
    locale: String? = null,
    layoutDirection: LayoutDirection? = null,
    contrast: Contrast? = null,
) {
    val ambient = LocalMode.current
    // The switch in the top bar pins a mode for this screen only. Until it is used, the screen
    // follows the theme around it.
    var pinned by remember { mutableStateOf<Mode?>(null) }
    val mode = pinned ?: ambient

    val render: @Composable () -> Unit = {
        AcmeTheme(mode = mode, contrast = contrast ?: LocalContrast.current) {
            val colors = LocalColors.current
            Column(
                Modifier
                    .fillMaxSize()
                    .background(colors.backgroundBase)
                    .windowInsetsPadding(WindowInsets.safeDrawing),
            ) {
                TopBar(
                    title = "Design system",
                    onBack = onBack,
                    trailing = {
                        Button(
                        label = if (mode == Mode.Dark) "Switch to light" else "Switch to dark",
                        onClick = { pinned = if (mode == Mode.Dark) Mode.Light else Mode.Dark },
                        variant = ButtonVariant.Ghost,
                        size = ControlSize.Sm,
                    )
                },
            )
            if (from == "glass") {
                GlassPreview(glass, autoscroll, open == PreviewOverlay.Sheet, Modifier.weight(1f).fillMaxWidth())
                return@Column
            }
            Column(
                modifier = (if (scrolls) Modifier.weight(1f).verticalScroll(rememberScrollState()) else Modifier)
                    .padding(Space.s4),
                verticalArrangement = Arrangement.spacedBy(Space.s8),
            ) {
                val sections = listOf<Pair<String, @Composable () -> Unit>>(
                    "colors" to { ColorsSection(colors) },
                    "text" to { TypographySection() },
                    "sizes" to { SizesSection(colors) },
                    "icons" to { IconsSection() },
                    "buttons" to { ButtonsSection(extraButtonVariants) },
                    "fields" to { TextFieldsSection() },
                    "selection" to { SelectionSection() },
                    "checkbox-group" to { CheckboxGroupSection() },
                    "toggle-group" to { ToggleGroupSection() },
                    "number-field" to { NumberFieldSection() },
                    "pin-input" to { PinInputSection() },
                    "file-upload" to { FileUploadSection() },
                    "steps" to { StepsSection() },
                    "extended" to { ExtendedComponentsSection() },
                    "tier1" to { Tier1ComponentsSection() },
                    "tier2" to { Tier2ComponentsSection() },
                    "tier3" to { Tier3ComponentsSection() },
                    "tier4" to { Tier4ComponentsSection(open) },
                    "rating" to { RatingSection() },
                    "color-picker" to { ColorPickerSection() },
                    "carousel" to { CarouselSection() },
                    "progress-ring" to { ProgressRingSection() },

                    "controls" to {
                        ControlsSection(
                            selectOpen = open == PreviewOverlay.Select,
                            datePickerOpen = open == PreviewOverlay.DatePicker,
                            dateRangeOpen = open == PreviewOverlay.DateRange,
                        )
                    },
                    "chips" to { ChipsSection() },
                    "tabs" to { TabsSection() },
                    "badges" to { BadgesSection(colors) },
                    "banners" to { BannersSection() },
                    "card" to { CardSection(colors) },
                    "media" to { MediaSection() },
                    "list" to { ListSection() },
                    "accordion" to { AccordionSection() },
                    "empty" to { EmptyStateSection() },
                    "navigation" to { NavigationSection(colors, sheetOpen = open == PreviewOverlay.Sheet) },
                    "navigation-rail" to { NavigationRailSection(colors) },
                    "sidebar" to { SidebarPlacesSection(colors) },
                    "menu" to { MenuSection(open = open == PreviewOverlay.Menu, popoverOpen = open == PreviewOverlay.Popover) },
                    "dialog" to { DialogSection(open = open == PreviewOverlay.Dialog) },
                    "toast" to { ToastSection(open = open == PreviewOverlay.Toast) },
                    "skeleton" to { SkeletonSection() },
                    "glass" to { Section("Glass") { GlassPreview(null, false, false) } },
                )
                for ((name, section) in sections.dropWhile { from != null && it.first != from }) {
                    key(name) { section() }
                }
            }
        }
    }
    }
    val withLocale: @Composable () -> Unit = if (!locale.isNullOrBlank()) {
        { Labels(locale = locale, applyDirection = layoutDirection == null, content = render) }
    } else {
        render
    }
    if (layoutDirection != null) {
        CompositionLocalProvider(LocalLayoutDirection provides layoutDirection, content = withLocale)
    } else {
        withLocale()
    }
}

@Composable
internal fun Section(title: String, content: @Composable ColumnScope.() -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(Space.s3)) {
        Text(title, style = Typography.title, heading = true)
        content()
    }
}

/** Samples side by side, wrapping onto the next line when the screen is narrow. */
@Composable
internal fun Samples(gap: Dp = Space.s2, content: @Composable FlowRowScope.() -> Unit) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(gap),
        verticalArrangement = Arrangement.spacedBy(Space.s2),
        itemVerticalAlignment = Alignment.CenterVertically,
        content = content,
    )
}

// The preview has to work without a network, so the picture it shows is part of the code: a
// 64-pixel PNG as a data URI, which Coil decodes like a downloaded one.
internal const val SamplePicture = "data:image/png;base64," +
    "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAC+klEQVR42u2ZLZOrMBSG+TlXVlYikcjIyMgjIyOPPDIS" +
    "iURGRiKRSCQSGde7HbY7vbvLZ9KG3unM4zrlvA85CSEkFytfmuQtEFvAWfnSvAUOIKBemrdAEGpybek6c+mtayvXFFsE" +
    "jIqJxUtvL679ydXELl8hGYyKhWv0ZWh+Tf9JXzuL8xeJJuBqWkh/cxhmHaIJXIZ6Of2tlw4n4JpiZfqRweDBBDqzScA1" +
    "xbEE1vfPYheFF+gqpSUIxk9n9ud05XRmgnEtoatuAlvSXwV6OynQVyogCPCV+yenM0OAvlKr1p9/RsBMVQwm0JUqy/hU" +
    "9HuyjA+t3TaJm3JGAP3pSjVz438ZipQP/YZBGCxNlQ4jsPLe35MzWNs/nZ0pHUAAAbamHyHSywJD0xt6rMCm5vnWSIvp" +
    "h7qYr+4rUCi5L/1IqSd3RK5veqMXA/gKABc+AsBFX9FQl66zo4nrG9fZoS5XBki6Cn1gOfcRYDn3DJB0JfqQpl4Caco9" +
    "A/gK7FhAvz3UIgsEaKG4AlKAj4AUEFmgQuUjUKGKLOAzj/1n8FWgLcmT3c+yQkn/6gEE2pLE9seZ4CJI6aQtKAib1tMs" +
    "46HqBhNoCwIO67YPELBoSIG2oBJVnk+208dPJaqwFQMLjBhEBMmZyPMrnAkEaRAfUeshAs8kaQp6ad4C/5lArUlLJYUU" +
    "DMYZPCIYSCG1VLUOLqDJH0MohVx/sCWFNIRBSvsKlApnFv6Fo6FcfPzdX0DvwxCx3OuN/vZOIwzR7hg7BQjU7uOgXw99" +
    "CdROgVrrrXAGoaLfwxnsCLNNwBJ5vsUvzu+PEo8SeHT6fQ5J9M7x7KWkJr0GJeRz0o8oIVcGWyVQKnpm+s9zX0XBBPJM" +
    "PF8gz8QqAUt6HgT1/PQjCGox3rLAOeWxBM4p9xUgwFjpPz9DAXoJBNnteO6UFgWKKQzquOlHDOqZkHMC0fvnrotmBLCY" +
    "Arg8ggBwORMyMVhMkWXiCAJZJmZCzglEXEC/LaY7BY6Q/jaPJ0P+BUIkpe4e8D4dAAAAAElFTkSuQmCC"

// A source that never loads: it is a data URI as well, but what it holds is not a picture.
internal const val BrokenPicture = "data:image/png;base64,bm90IGEgcGljdHVyZQ=="
