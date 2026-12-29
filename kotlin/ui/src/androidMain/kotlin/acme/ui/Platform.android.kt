package acme.ui

import androidx.compose.ui.platform.LocalContext
import androidx.compose.runtime.remember
import android.app.UiModeManager
import android.os.Build
import android.provider.Settings
import acme.tokens.Contrast
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import acme.tokens.Input
import androidx.compose.runtime.Composable
import androidx.compose.ui.input.key.Key
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.SemanticsPropertyReceiver
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import android.icu.text.DateFormat
import android.icu.text.DateFormatSymbols
import android.icu.text.DateIntervalFormat
import android.icu.util.Calendar
import android.icu.util.DateInterval
import android.icu.util.GregorianCalendar
import android.icu.util.ULocale
import android.text.format.DateUtils
import java.util.Date
import java.util.Locale
import kotlinx.datetime.DayOfWeek
import kotlinx.datetime.LocalDate
import kotlinx.datetime.YearMonth
import kotlinx.datetime.isoDayNumber
import kotlinx.datetime.number

/** A phone or tablet is used with fingers. */
actual val platformInput: Input = Input.Touch

// Android reports a keyboard's context menu key as its Menu key.
actual val contextMenuKey: Key = Key.Menu

// Android has no "reduce motion" switch of its own: "Remove animations" sets this scale to 0.
@Composable
actual fun systemReducedMotion(): Boolean {
    val resolver = LocalContext.current.contentResolver
    return remember(resolver) {
        Settings.Global.getFloat(resolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
    }
}

// Android 14 has a contrast level, from -1 to 1, in Settings > Accessibility > Color and motion:
// standard is 0, and medium and high are more. Before it there is only High contrast text,
// which outlines text and is not offered to apps.
@Composable
actual fun systemContrast(): Contrast {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return Contrast.Standard
    val context = LocalContext.current
    val modes = remember(context) { context.getSystemService(UiModeManager::class.java) }
    var level by remember(modes) { mutableStateOf(modes.contrast) }
    DisposableEffect(modes) {
        val listener = UiModeManager.ContrastChangeListener { level = it }
        modes.addContrastChangeListener(context.mainExecutor, listener)
        onDispose { modes.removeContrastChangeListener(listener) }
    }
    return if (level > 0f) Contrast.More else Contrast.Standard
}

@Composable
actual fun WindowLayer(onDismiss: () -> Unit, content: @Composable () -> Unit) {
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(
            // What is shown draws its own scrim from the token and takes the taps on it.
            dismissOnClickOutside = false,
            usePlatformDefaultWidth = false,
            // The scrim covers the system bars; what is shown pads itself.
            decorFitsSystemWindows = false,
        ),
    ) {
        // Android dims the screen behind a dialog on its own, which would darken the scrim twice.
        val window = (LocalView.current.parent as? DialogWindowProvider)?.window
        SideEffect { window?.setDimAmount(0f) }
        content()
    }
}

// ICU rather than java.time, which has no pattern for a month and a year ("yMMMM") before
// Java 19. ICU is the system's own locale data, from API 24.
actual fun calendarLocale(): CalendarLocale = IcuCalendarLocale(Locale.getDefault())

/** The calendars whose months are those of the grid, though some count other years. */
private val GridCalendars = setOf("gregorian", "buddhist", "japanese", "roc")

/**
 * The locale that names the days and the months. The grid is of Gregorian months, so a locale that
 * asks for a calendar of other months (`fa-IR-u-ca-persian`) writes days in the Gregorian one here.
 * The calendar is part of the locale: a formatter given another one keeps the names of the locale's.
 */
private fun gridLocale(own: ULocale): ULocale =
    if (Calendar.getInstance(own).type in GridCalendars) own else own.setKeywordValue("calendar", "gregorian")

private class IcuCalendarLocale(device: Locale) : CalendarLocale {
    override val firstDayOfWeek: DayOfWeek = isoDay(Calendar.getInstance(device).firstDayOfWeek)
    private val locale = gridLocale(ULocale.forLocale(device))
    private val month = DateFormat.getInstanceForSkeleton("yMMMM", locale)
    private val medium = DateFormat.getDateInstance(DateFormat.MEDIUM, locale)
    private val full = DateFormat.getDateInstance(DateFormat.FULL, locale)
    // The skeleton of the medium form: "Mar 10 – 14, 2026", "2026. 3. 10. ~ 14.".
    private val interval = DateIntervalFormat.getInstance("yMMMd", locale)
    // Counted from Sunday, at 1.
    private val initials = DateFormatSymbols.getInstance(locale)
        .getWeekdays(DateFormatSymbols.STANDALONE, DateFormatSymbols.NARROW)

    override fun monthTitle(month: YearMonth): String = this.month.format(at(month.year, month.month.number, 1))

    override fun weekdayInitial(day: DayOfWeek): String = initials[day.isoDayNumber % 7 + 1]

    override fun mediumDate(date: LocalDate): String = medium.format(at(date))

    override fun longDate(date: LocalDate, today: Boolean): String {
        val name = full.format(at(date))
        if (!today) return name
        // "Today" in the system's language, as the system's own lists say it.
        val now = System.currentTimeMillis()
        return "${DateUtils.getRelativeTimeSpanString(now, now, DateUtils.DAY_IN_MILLIS)}, $name"
    }

    override fun formatRange(start: LocalDate, end: LocalDate): String =
        interval.format(DateInterval(at(start).time, at(end).time))

    // "j": the hour on the locale's own clock, of 12 or 24 hours.
    private val time = DateFormat.getInstanceForSkeleton("jmm", locale)

    override fun shortTime(hour: Int, minute: Int): String =
        time.format(GregorianCalendar(2000, 0, 1, hour, minute).time)

    private fun at(date: LocalDate): Date = at(date.year, date.month.number, date.day)

    // At noon, so that no change of the clock moves the moment into another day.
    private fun at(year: Int, month: Int, day: Int): Date = GregorianCalendar(year, month - 1, day, 12, 0).time
}

/** The ISO weekday of a [Calendar] weekday, which counts from Sunday at 1. */
private fun isoDay(day: Int): DayOfWeek = DayOfWeek(if (day == Calendar.SUNDAY) 7 else day - 1)

actual fun decomposeText(text: String): String =
    java.text.Normalizer.normalize(text, java.text.Normalizer.Form.NFD)

actual fun SemanticsPropertyReceiver.desktopAccessibleDescription(
    label: String,
    state: String?,
    error: String?,
) {
    contentDescription = label
}

actual fun SemanticsPropertyReceiver.desktopPaneTitle(title: String) {
    paneTitle = title
}
