package acme.app

import acme.tokens.Contrast
import acme.tokens.Mode
import acme.ui.PreviewOverlay
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Window
import androidx.compose.ui.window.application
import androidx.compose.ui.window.rememberWindowState

/**
 * `--design` opens the design preview instead of the home screen. `--light` and `--dark` pin
 * the mode; without either the app follows the system. `--section <key>`, `--open <overlay>`,
 * `--more-contrast` / `--standard-contrast`, and `--locale <tag>` configure the preview for
 * screenshot and accessibility passes.
 */
fun main(args: Array<String>) {
    val argList = args.toList()
    fun value(flag: String): String? = argList.zipWithNext().firstOrNull { it.first == flag }?.second
    val design = "--design" in args
    val mode = when {
        "--light" in args -> Mode.Light
        "--dark" in args -> Mode.Dark
        else -> null
    }
    val contrast = when {
        "--more-contrast" in args -> Contrast.More
        "--standard-contrast" in args -> Contrast.Standard
        else -> null
    }
    val open = value("--open")?.lowercase()?.let { name ->
        when (name) {
            "sheet" -> PreviewOverlay.Sheet
            "menu" -> PreviewOverlay.Menu
            "popover" -> PreviewOverlay.Popover
            "select" -> PreviewOverlay.Select
            "datepicker" -> PreviewOverlay.DatePicker
            "daterange" -> PreviewOverlay.DateRange
            "dialog" -> PreviewOverlay.Dialog
            "toast" -> PreviewOverlay.Toast
            else -> error("Unknown --open overlay `$name`: use sheet, menu, popover, select, datepicker, daterange, dialog, or toast")
        }
    }
    val section = value("--section")
    val glass = value("--glass")
    val locale = value("--locale")
    // macOS draws the title bar light whatever the mode, unless it is told before the first
    // window opens.
    System.setProperty(
        "apple.awt.application.appearance",
        when (mode) {
            Mode.Light -> "NSAppearanceNameAqua"
            Mode.Dark -> "NSAppearanceNameDarkAqua"
            null -> "system"
        },
    )
    application {
        var inDesign by remember { mutableStateOf(design || section != null || open != null) }
        Window(
            onCloseRequest = ::exitApplication,
            title = if (inDesign) "Acme design system — Acme" else "Acme",
            state = rememberWindowState(width = 960.dp, height = 720.dp),
        ) {
            App(
                startInDesign = design || section != null || open != null,
                mode = mode,
                section = section,
                glass = glass,
                autoscroll = "--autoscroll" in args,
                sheet = "--sheet" in args,
                open = open,
                contrast = contrast,
                locale = locale,
                onScreenChange = { inDesign = it },
            )
        }
    }
}
