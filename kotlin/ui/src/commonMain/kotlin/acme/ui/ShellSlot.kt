package acme.ui

import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

// In a file of its own: `xds eject` copies the file of a component, and an AppShell and a Sidebar
// of which one is a copy have to use the same slot.

/**
 * The part of an [AppShell] that its [Sidebar] is drawn in: what the shell says to the sidebar, and
 * hears from it.
 *
 * @param drawer Whether it is the drawer, which has a surface and a padding of its own.
 */
class ShellSlot(val drawer: Boolean = false) {
    /**
     * Whether the slot is as narrow as a rail, which the [Sidebar] in it sets. The shell reads it
     * as it lays the slot out, in the frame it is set.
     */
    var collapsed by mutableStateOf(false)
}

/** The slot of the closest [AppShell], for what is drawn in it to fit. Null outside a shell. */
val LocalShellSlot = compositionLocalOf<ShellSlot?> { null }
