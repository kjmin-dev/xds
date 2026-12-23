package acme.ui

import platform.Foundation.NSLocale
import platform.Foundation.NSNumber
import platform.Foundation.NSNumberFormatter
import platform.Foundation.NSNumberFormatterDecimalStyle

private fun formatter(locale: String) =
    NSNumberFormatter().apply {
        this.locale = NSLocale(localeIdentifier = locale)
        numberStyle = NSNumberFormatterDecimalStyle
        usesGroupingSeparator = false
        maximumFractionDigits = 15u
    }

internal actual fun formatFieldNumber(value: Double, locale: String): String =
    formatter(locale).stringFromNumber(NSNumber(double = value)) ?: value.toString()

internal actual fun formatShortNumber(value: Double, locale: String): String =
    formatter(locale)
        .apply {
            usesGroupingSeparator = true
            maximumFractionDigits = 2u
        }
        .stringFromNumber(NSNumber(double = value)) ?: value.toString()

internal actual fun fieldNumberSeparators(locale: String): Pair<String, String> =
    formatter(locale).let {
        it.decimalSeparator to it.groupingSeparator
    }
