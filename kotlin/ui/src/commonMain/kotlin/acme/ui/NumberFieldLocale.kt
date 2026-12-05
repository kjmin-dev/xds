package acme.ui

import kotlin.math.pow

internal expect fun formatFieldNumber(value: Double, locale: String): String

internal expect fun fieldNumberSeparators(locale: String): Pair<String, String>

internal fun parseFieldNumber(text: String, locale: String): Double? {
    val (decimal, group) = fieldNumberSeparators(locale)
    val normalized =
        text
            .trim()
            .replace(group, "")
            .replace(decimal, ".")
            .map { it.digitToIntOrNull()?.toString() ?: it.toString() }
            .joinToString("")
    if (!Regex("[+-]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)").matches(normalized)) return null
    return normalized.toDoubleOrNull()?.takeIf { it.isFinite() }
}

internal fun stepFieldNumber(
    value: Double?,
    direction: Int,
    step: Double,
    min: Double?,
    max: Double?,
): Double {
    val next = if (value == null) 0.0 else value + direction * step
    // Decimal keyboard steps should not expose binary floating-point tails.
    val scale =
        10.0.pow(
            (15 - kotlin.math.floor(kotlin.math.log10(kotlin.math.abs(next).coerceAtLeast(1.0))))
                .coerceIn(0.0, 15.0)
        )
    return (kotlin.math.round(next * scale) / scale).coerceIn(
        min ?: Double.NEGATIVE_INFINITY,
        max ?: Double.POSITIVE_INFINITY,
    )
}
