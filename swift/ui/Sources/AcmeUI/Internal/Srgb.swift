import Foundation

func normalizedHex(_ input: String?) -> String? {
  guard var digits = input?.trimmingCharacters(in: .whitespacesAndNewlines) else { return nil }
  if digits.first == "#" { digits.removeFirst() }
  guard [3, 6].contains(digits.utf8.count),
    digits.allSatisfy({ "0123456789abcdefABCDEF".contains($0) })
  else { return nil }
  if digits.count == 3 { digits = digits.map { String(repeating: String($0), count: 2) }.joined() }
  return "#" + digits.uppercased()
}
struct PickerHsv: Equatable {
  var h: Double
  var s: Double
  var v: Double
  var hex: String {
    let hue =
      h.isFinite
      ? (h.truncatingRemainder(dividingBy: 360) + 360).truncatingRemainder(dividingBy: 360) : 0
    let sat = s.isFinite ? min(1, max(0, s)) : 0
    let bright = v.isFinite ? min(1, max(0, v)) : 0
    func channel(_ n: Double) -> Int {
      let k = (n + hue / 60).truncatingRemainder(dividingBy: 6)
      return Int((255 * bright * (1 - sat * max(0, min(k, 4 - k, 1)))).rounded())
    }
    return String(format: "#%02X%02X%02X", channel(5), channel(3), channel(1))
  }
  static func from(_ input: String) -> Self {
    let n = Int((normalizedHex(input) ?? "#000000").dropFirst(), radix: 16) ?? 0
    let r = Double((n >> 16) & 255) / 255
    let g = Double((n >> 8) & 255) / 255
    let b = Double(n & 255) / 255
    let v = max(r, g, b)
    let d = v - min(r, g, b)
    let sector = d == 0 ? 0 : v == r ? (g - b) / d : v == g ? 2 + (b - r) / d : 4 + (r - g) / d
    return Self(
      h: (sector * 60 + 360).truncatingRemainder(dividingBy: 360), s: v == 0 ? 0 : d / v, v: v)
  }
}
