import 'dart:math' as math;

String? normalizedHex(String? input) {
  final digits = input?.trim().replaceFirst(RegExp(r'^#'), '');
  if (digits == null ||
      !RegExp(r'^(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$').hasMatch(digits)) {
    return null;
  }
  return '#${(digits.length == 3 ? digits.split('').map((d) => d + d).join() : digits).toUpperCase()}';
}

class PickerHsv {
  const PickerHsv(this.h, this.s, this.v);
  final double h, s, v;
  String hex() {
    final hue = h.isFinite ? h % 360 : 0.0;
    final sat = s.isFinite ? s.clamp(0.0, 1.0) : 0.0;
    final bright = v.isFinite ? v.clamp(0.0, 1.0) : 0.0;
    String channel(int n) {
      final k = (n + hue / 60) % 6;
      return (255 *
              bright *
              (1 - sat * math.max(0.0, math.min(k, math.min(4 - k, 1.0)))))
          .round()
          .toRadixString(16)
          .padLeft(2, '0');
    }

    return '#${channel(5)}${channel(3)}${channel(1)}'.toUpperCase();
  }

  factory PickerHsv.from(String input) {
    final hex = normalizedHex(input) ?? '#000000';
    double channel(int n) =>
        int.parse(hex.substring(n, n + 2), radix: 16) / 255;
    final r = channel(1), g = channel(3), b = channel(5);
    final v = math.max(r, math.max(g, b)), d = v - math.min(r, math.min(g, b));
    final sector = d == 0
        ? 0.0
        : v == r
        ? (g - b) / d
        : v == g
        ? 2 + (b - r) / d
        : 4 + (r - g) / d;
    return PickerHsv((sector * 60 + 360) % 360, v == 0 ? 0 : d / v, v);
  }
}
