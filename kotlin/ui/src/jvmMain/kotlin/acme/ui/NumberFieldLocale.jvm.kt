package acme.ui

import java.text.DecimalFormatSymbols
import java.text.NumberFormat
import java.util.Locale

actual fun formatFieldNumber(value: Double, locale: String): String =
    NumberFormat.getNumberInstance(Locale.forLanguageTag(locale))
        .apply {
            isGroupingUsed = false
            maximumFractionDigits = 15
        }
        .format(value)

actual fun formatShortNumber(value: Double, locale: String): String =
    NumberFormat.getNumberInstance(Locale.forLanguageTag(locale))
        .apply { maximumFractionDigits = 2 }
        .format(value)

actual fun fieldNumberSeparators(locale: String): Pair<String, String> =
    DecimalFormatSymbols.getInstance(Locale.forLanguageTag(locale)).let {
        it.decimalSeparator.toString() to it.groupingSeparator.toString()
    }
