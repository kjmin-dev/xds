package acme.ui

import platform.UIKit.UIAccessibilityDarkerSystemColorsEnabled
import platform.UIKit.UIAccessibilityIsReduceMotionEnabled
import acme.tokens.Contrast
import androidx.compose.runtime.remember
import acme.tokens.Input
import androidx.compose.runtime.Composable
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.SemanticsPropertyReceiver
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import kotlinx.datetime.DayOfWeek
import kotlinx.datetime.LocalDate
import kotlinx.datetime.YearMonth
import kotlinx.datetime.isoDayNumber
import kotlinx.datetime.number
import platform.Foundation.NSCalendar
import platform.Foundation.NSCalendarIdentifierGregorian
import platform.Foundation.NSDate
import platform.Foundation.NSDateComponents
import platform.Foundation.NSDateFormatter
import platform.Foundation.NSDateFormatterFullStyle
import platform.Foundation.NSDateFormatterMediumStyle
import platform.Foundation.NSDateFormatterNoStyle
import platform.Foundation.NSDateIntervalFormatter
import platform.Foundation.NSDateIntervalFormatterMediumStyle
import platform.Foundation.NSDateIntervalFormatterNoStyle
import platform.Foundation.NSLocale
import platform.Foundation.NSString
import platform.Foundation.create
import platform.Foundation.decomposedStringWithCanonicalMapping
import platform.Foundation.currentLocale

/** A phone or tablet is used with fingers. */
actual val platformInput: Input = Input.Touch

// The Menu key of a hardware keyboard, where one has it.
internal actual val contextMenuKey: Key = Key.Menu

@Composable
internal actual fun systemReducedMotion(): Boolean = remember { UIAccessibilityIsReduceMotionEnabled() }

// Increase Contrast, in Settings > Accessibility > Display & Text Size, which UIKit names darker
// system colors.
@Composable
internal actual fun systemContrast(): Contrast =
    remember { if (UIAccessibilityDarkerSystemColorsEnabled()) Contrast.More else Contrast.Standard }

@OptIn(ExperimentalComposeUiApi::class)
@Composable
internal actual fun WindowLayer(onDismiss: () -> Unit, content: @Composable () -> Unit) {
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(
            // What is shown draws its own scrim from the token and takes the taps on it.
            dismissOnClickOutside = false,
            scrimColor = Color.Transparent,
            usePlatformDefaultWidth = false,
            // The scrim covers the status bar and the home indicator; what is shown pads itself.
            usePlatformInsets = false,
            // What is shown moves in with the motion tokens, and not at all when Reduce Motion
            // is on. The layer's own fade would come on top of that, whatever the setting.
            animateTransition = false,
        ),
        content = content,
    )
}

internal actual fun calendarLocale(): CalendarLocale = AppleCalendarLocale()

private class AppleCalendarLocale : CalendarLocale {
    // The grid counts days the Gregorian way, so the names do too, whichever calendar the system
    // is set to. The week still starts where the person's settings say.
    private val gregorian = NSCalendar(calendarIdentifier = NSCalendarIdentifierGregorian)
    override val firstDayOfWeek: DayOfWeek = NSCalendar.currentCalendar.firstWeekday.toInt().let {
        // Counted from Sunday, at 1.
        DayOfWeek(if (it == 1) 7 else it - 1)
    }
    private val month = formatter { setLocalizedDateFormatFromTemplate("yMMMM") }
    private val medium = formatter { dateStyle = NSDateFormatterMediumStyle }
    private val full = formatter { dateStyle = NSDateFormatterFullStyle }
    // "Today" in the system's language: a relative formatter says it instead of the date.
    private val relative = formatter {
        dateStyle = NSDateFormatterMediumStyle
        doesRelativeDateFormatting = true
    }
    // From Sunday.
    private val initials = month.veryShortStandaloneWeekdaySymbols
    // The medium form of both days, leaving out what they share: "Mar 10 – 14, 2026".
    private val interval = NSDateIntervalFormatter().apply {
        locale = NSLocale.currentLocale
        calendar = gregorian
        dateStyle = NSDateIntervalFormatterMediumStyle
        timeStyle = NSDateIntervalFormatterNoStyle
    }

    override fun monthTitle(month: YearMonth): String = this.month.stringFromDate(at(month.year, month.month.number, 1))

    override fun weekdayInitial(day: DayOfWeek): String = initials[day.isoDayNumber % 7] as String

    override fun mediumDate(date: LocalDate): String = medium.stringFromDate(at(date))

    override fun longDate(date: LocalDate, today: Boolean): String {
        val name = full.stringFromDate(at(date))
        return if (today) "${relative.stringFromDate(at(date))}, $name" else name
    }

    override fun formatRange(start: LocalDate, end: LocalDate): String =
        interval.stringFromDate(at(start), toDate = at(end))

    // "j": the hour on the clock the person's settings choose, of 12 or 24 hours.
    private val time = NSDateFormatter().apply {
        locale = NSLocale.currentLocale
        calendar = gregorian
        setLocalizedDateFormatFromTemplate("jmm")
    }

    override fun shortTime(hour: Int, minute: Int): String = time.stringFromDate(
        gregorian.dateFromComponents(
            NSDateComponents().apply {
                year = 2000
                month = 1
                day = 1
                this.hour = hour.toLong()
                this.minute = minute.toLong()
            },
        )!!,
    )

    private fun formatter(setUp: NSDateFormatter.() -> Unit) = NSDateFormatter().apply {
        locale = NSLocale.currentLocale
        calendar = gregorian
        timeStyle = NSDateFormatterNoStyle
        setUp()
    }

    private fun at(date: LocalDate): NSDate = at(date.year, date.month.number, date.day)

    // At noon, so that no change of the clock moves the moment into another day.
    private fun at(year: Int, month: Int, day: Int): NSDate = gregorian.dateFromComponents(
        NSDateComponents().apply {
            this.year = year.toLong()
            this.month = month.toLong()
            this.day = day.toLong()
            hour = 12
        },
    )!!
}

internal actual fun decomposeText(text: String): String =
    NSString.create(string = text).decomposedStringWithCanonicalMapping

internal actual fun SemanticsPropertyReceiver.desktopAccessibleDescription(
    label: String,
    state: String?,
    error: String?,
) {
    contentDescription = label
}

internal actual fun SemanticsPropertyReceiver.desktopPaneTitle(title: String) {
    paneTitle = title
}
