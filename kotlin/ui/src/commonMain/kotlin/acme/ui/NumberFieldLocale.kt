package acme.ui

import kotlin.math.pow

internal expect fun formatFieldNumber(value: Double, locale: String): String

/** A number to be read and not edited: its digits grouped, and at most two decimals. */
internal expect fun formatShortNumber(value: Double, locale: String): String

internal expect fun fieldNumberSeparators(locale: String): Pair<String, String>

internal fun normalizeZero(value: Double): Double = if (value == 0.0) 0.0 else value

private fun isSpaceSeparator(ch: Char): Boolean =
    ch.isWhitespace() || ch.category == CharCategory.SPACE_SEPARATOR

private fun normalizeDecimalDigit(ch: Char): Char {
    if (ch in '0'..'9') return ch
    if (ch.category != CharCategory.DECIMAL_DIGIT_NUMBER) return ch
    var value = 0
    var cursor = ch.code
    while (
        cursor > 0 &&
            (cursor - 1).toChar().category == CharCategory.DECIMAL_DIGIT_NUMBER &&
            value < 9
    ) {
        cursor--
        value++
    }
    return ('0'.code + value).toChar()
}

private fun isAsciiDigits(text: String): Boolean = text.isNotEmpty() && text.all { it in '0'..'9' }

private fun stripValidatedGrouping(intPart: String, group: String, decimal: String): String? {
    if (intPart.isEmpty()) return ""
    val useGroup = group.isNotEmpty() && group != decimal
    val groups =
        when {
            !useGroup -> listOf(intPart)
            group.all(::isSpaceSeparator) -> intPart.split { isSpaceSeparator(it) }
            else -> intPart.split(group)
        }
    if (groups.size == 1) {
        return if (isAsciiDigits(groups[0])) groups[0] else null
    }
    if (groups.any { !isAsciiDigits(it) }) return null
    if (groups.first().length !in 1..3 || groups.last().length != 3) return null
    if (groups.size > 2 && groups.subList(1, groups.lastIndex).any { it.length !in 2..3 }) {
        return null
    }
    return groups.joinToString("")
}

private fun String.split(predicate: (Char) -> Boolean): List<String> {
    val parts = mutableListOf<String>()
    var start = 0
    for (index in indices) {
        if (predicate(this[index])) {
            parts.add(substring(start, index))
            start = index + 1
        }
    }
    parts.add(substring(start))
    return parts
}

internal fun parseFieldNumber(text: String, locale: String): Double? {
    val (decimal, group) = fieldNumberSeparators(locale)
    val cleaned =
        text
            .filterNot { it == '\u061C' || it == '\u200E' || it == '\u200F' }
            .trim(::isSpaceSeparator)
            .map { ch -> if (ch == '\u2212') '-' else normalizeDecimalDigit(ch) }
            .joinToString("")
    if (cleaned.isEmpty()) return null
    val sign =
        when (cleaned[0]) {
            '+', '-' -> cleaned[0].toString()
            else -> ""
        }
    val body = if (sign.isNotEmpty()) cleaned.substring(1) else cleaned
    if (body.isEmpty()) return null
    val decimalParts = if (decimal.isNotEmpty()) body.split(decimal) else listOf(body)
    if (decimalParts.size > 2) return null
    val intPart = stripValidatedGrouping(decimalParts[0], group, decimal) ?: return null
    val fracPart = decimalParts.getOrNull(1)
    if (fracPart != null && fracPart.any { it !in '0'..'9' }) return null
    if (intPart.isEmpty() && fracPart.isNullOrEmpty()) return null
    val normalized =
        if (fracPart == null) "$sign$intPart" else "$sign$intPart.$fracPart"
    return normalized.toDoubleOrNull()?.takeIf { it.isFinite() }?.let(::normalizeZero)
}

internal fun stepFieldNumber(
    value: Double?,
    direction: Int,
    step: Double,
    min: Double?,
    max: Double?,
): Double {
    val raw = if (value == null) 0.0 else value + direction * step
    val finite =
        when {
            raw.isFinite() -> raw
            raw > 0 -> Double.MAX_VALUE
            raw < 0 -> -Double.MAX_VALUE
            else -> value ?: 0.0
        }
    // Decimal keyboard steps should not expose binary floating-point tails.
    val scale =
        10.0.pow(
            (15 - kotlin.math.floor(kotlin.math.log10(kotlin.math.abs(finite).coerceAtLeast(1.0))))
                .coerceIn(0.0, 15.0)
        )
    val rounded = kotlin.math.round(finite * scale) / scale
    val bounded =
        (if (rounded.isFinite()) rounded else finite).coerceIn(
            min ?: -Double.MAX_VALUE,
            max ?: Double.MAX_VALUE,
        )
    return normalizeZero(bounded)
}
