// The app, as every platform shows it: the Android activity, the desktop window and the iOS
// view controller all draw `App()`.

package acme.app

import acme.tokens.Contrast
import acme.tokens.Mode
import acme.ui.AcmeTheme
import acme.ui.DesignPreview
import acme.ui.PreviewOverlay
import acme.ui.systemMode
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue

/**
 * @param startInDesign Opens the design preview instead of the home screen.
 * @param mode Pins light or dark. Without it the app follows the system.
 */
@Composable
fun App(
    startInDesign: Boolean = false,
    mode: Mode? = null,
    section: String? = null,
    glass: String? = null,
    autoscroll: Boolean = false,
    sheet: Boolean = false,
    open: PreviewOverlay? = null,
    contrast: Contrast? = null,
    locale: String? = null,
    onScreenChange: ((Boolean) -> Unit)? = null,
) {
    // Two screens need no navigation library: which one is showing is a single flag. It is
    // saved, so turning an Android phone does not drop back to the home screen.
    var design by rememberSaveable { mutableStateOf(startInDesign) }
    LaunchedEffect(design) { onScreenChange?.invoke(design) }
    val body: @Composable () -> Unit = {
        if (design) {
            BackHandler { design = false }
            DesignPreview(
                section = section,
                glass = glass,
                autoscroll = autoscroll,
                sheet = sheet,
                locale = locale,
                open = open,
                contrast = contrast,
                onBack = { design = false },
            )
        } else {
            Home(onOpenDesign = { design = true })
        }
    }
    if (contrast != null) {
        AcmeTheme(mode = mode ?: systemMode(), contrast = contrast, content = body)
    } else {
        AcmeTheme(mode = mode ?: systemMode(), content = body)
    }
}

/** Calls [onBack] for the system's Back button. Only Android has one. */
@Composable
internal expect fun BackHandler(onBack: () -> Unit)
