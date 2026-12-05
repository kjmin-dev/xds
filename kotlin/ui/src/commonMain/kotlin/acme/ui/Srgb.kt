package acme.ui

import kotlin.math.roundToInt

internal fun normalizedHex(input: String?): String? {
    val digits = input?.trim()?.removePrefix("#") ?: return null
    if (digits.length !in listOf(3, 6) || !digits.all { it in "0123456789abcdefABCDEF" })
        return null
    return "#" +
        (if (digits.length == 3) digits.map { "$it$it" }.joinToString("") else digits).uppercase()
}

internal data class PickerHsv(val h: Double, val s: Double, val v: Double) {
    fun hex(): String {
        val hue = if (h.isFinite()) ((h % 360) + 360) % 360 else 0.0
        val sat = if (s.isFinite()) s.coerceIn(0.0, 1.0) else 0.0
        val bright = if (v.isFinite()) v.coerceIn(0.0, 1.0) else 0.0
        fun channel(n: Int): String {
            val k = (n + hue / 60) % 6
            return (255 * bright * (1 - sat * maxOf(0.0, minOf(k, 4 - k, 1.0))))
                .roundToInt()
                .toString(16)
                .padStart(2, '0')
        }
        return ("#" + channel(5) + channel(3) + channel(1)).uppercase()
    }

    companion object {
        fun from(input: String): PickerHsv {
            val hex = normalizedHex(input) ?: "#000000"
            fun channel(n: Int) = hex.substring(n, n + 2).toInt(16) / 255.0
            val r = channel(1)
            val g = channel(3)
            val b = channel(5)
            val v = maxOf(r, g, b)
            val d = v - minOf(r, g, b)
            val sector =
                when {
                    d == 0.0 -> 0.0
                    v == r -> (g - b) / d
                    v == g -> 2 + (b - r) / d
                    else -> 4 + (r - g) / d
                }
            return PickerHsv((sector * 60 + 360) % 360, if (v == 0.0) 0.0 else d / v, v)
        }
    }
}
