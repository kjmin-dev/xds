// What differs per platform. Everything else in this package is common code.

package acme.ui

import acme.tokens.Contrast
import acme.tokens.Input
import androidx.compose.runtime.Composable
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsPropertyReceiver
import kotlinx.datetime.DayOfWeek
import kotlinx.datetime.LocalDate
import kotlinx.datetime.YearMonth

/** The platform's input device: pointer on the desktop, touch on Android and iOS. */
expect val platformInput: Input

/**
 * The key that asks for a context menu, beside the right Ctrl of a Windows keyboard. Compose has
 * no one name for it: each platform knows it by a key code of its own.
 */
internal expect val contextMenuKey: Key

/** Whether the system is set to reduce motion. False where the platform has no such setting to read. */
@Composable
internal expect fun systemReducedMotion(): Boolean

/**
 * Whether the system is set to more contrast: the contrast level on Android 14 and later, and
 * Increase Contrast on iOS. Standard where the platform has no such setting to read.
 */
@Composable
internal expect fun systemContrast(): Contrast

/**
 * A layer over the whole window, above everything else in it, for what interrupts the screen: a
 * sheet or a dialog, with its scrim. It takes the focus and every press while it is there. Back
 * and Escape call [onDismiss]. The layer draws nothing itself: the content fills it.
 */
@Composable
internal expect fun WindowLayer(onDismiss: () -> Unit, content: @Composable () -> Unit)

/**
 * The names and the week of the locale the app runs in, for a [DatePicker] and a
 * [DateRangePicker]. Each platform has
 * them from its own locale data, so they read as the platform's own calendars do.
 */
internal interface CalendarLocale {
    /** The day each week of the calendar starts on: Sunday in the United States, Monday in most of Europe. */
    val firstDayOfWeek: DayOfWeek

    /** The heading of a month: "March 2026", "2026년 3월". */
    fun monthTitle(month: YearMonth): String

    /** The heading of a weekday's column: "T", "화". */
    fun weekdayInitial(day: DayOfWeek): String

    /** A day as the field shows it: "Mar 10, 2026", "2026. 3. 10.". */
    fun mediumDate(date: LocalDate): String

    /**
     * A day in full, for a screen reader: "Tuesday, March 10, 2026". With [today], the
     * platform's word for today comes first where it has one.
     */
    fun longDate(date: LocalDate, today: Boolean): String

    /**
     * A range of days as a [DateRangePicker]'s field shows it, in the medium form: "Mar 10 – 14,
     * 2026" where the platform formats an interval and leaves out what the two days share.
     */
    fun formatRange(start: LocalDate, end: LocalDate): String

    /**
     * A time of day as a [TimePicker] shows it, in hours and minutes on the locale's own clock:
     * "9:30 AM", "09:30", "오전 9:30".
     */
    fun shortTime(hour: Int, minute: Int): String
}

internal expect fun calendarLocale(): CalendarLocale

/** `text` in Unicode's canonical decomposition (NFD), each accent apart from its letter. */
internal expect fun decomposeText(text: String): String

/**
 * Sets the accessible name of a control, folding [state] and [error] into `ContentDescription`
 * on JVM desktop where Compose's AWT accessibility bridge ignores `StateDescription` and `Error`.
 * Android and iOS keep only [label] so TalkBack and iOS VoiceOver do not announce them twice.
 */
internal expect fun SemanticsPropertyReceiver.desktopAccessibleDescription(
    label: String,
    state: String? = null,
    error: String? = null,
)

/**
 * Sets `paneTitle` on an overlay container and mirrors it to `ContentDescription` on JVM desktop,
 * where Compose's AWT bridge ignores `PaneTitle` and would otherwise expose an unnamed panel.
 */
internal expect fun SemanticsPropertyReceiver.desktopPaneTitle(title: String)
