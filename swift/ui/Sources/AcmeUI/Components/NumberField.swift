import SwiftUI

public struct AcmeNumberField: View {
    private let label: String
    @Binding private var value: Double?
    private let min: Double?
    private let max: Double?
    private let step: Double
    private let locale: String
    private let description: String?
    private let error: String?
    private let disabled: Bool
    private let incrementLabel: String?
    private let decrementLabel: String?
    private let onCommit: ((Double?) -> Void)?
    @State private var draft = ""
    @State private var source: Double?
    @State private var committed: Double?
    @Environment(\.acmeLabels) private var labels

    public init(
        label: String, value: Binding<Double?>, min: Double? = nil, max: Double? = nil,
        step: Double = 1, locale: String = "en-US", description: String? = nil,
        error: String? = nil, disabled: Bool = false, incrementLabel: String? = nil,
        decrementLabel: String? = nil, onCommit: ((Double?) -> Void)? = nil
    ) {
        precondition(
            (value.wrappedValue == nil || value.wrappedValue!.isFinite) && step.isFinite && step > 0
                && (min == nil || min!.isFinite) && (max == nil || max!.isFinite)
                && (min == nil || max == nil || min! <= max!))
        self.label = label
        self._value = value
        self.min = min
        self.max = max
        self.step = step
        self.locale = locale
        self.description = description
        self.error = error
        self.disabled = disabled
        self.incrementLabel = incrementLabel
        self.decrementLabel = decrementLabel
        self.onCommit = onCommit
        self._committed = State(initialValue: value.wrappedValue)
        self._source = State(initialValue: value.wrappedValue)
        self._draft = State(initialValue: Self.format(value.wrappedValue, locale: locale))
    }
    private static func formatter(_ locale: String) -> NumberFormatter {
        let formatter = NumberFormatter()
        formatter.locale = Locale(identifier: locale)
        formatter.numberStyle = .decimal
        formatter.usesGroupingSeparator = false
        formatter.maximumFractionDigits = 15
        return formatter
    }
    static func format(_ value: Double?, locale: String) -> String {
        guard let value else { return "" }
        return formatter(locale).string(from: NSNumber(value: value)) ?? String(value)
    }
    /// The digits of the whole part, or nil where a separator does not stand between thousands.
    ///
    /// The key of the decimal pad is the decimal separator of the phone's region, not of the
    /// field's locale, so to drop the comma of "1,5" would make fifteen of one and a half.
    private static func ungroup(_ whole: String, by separator: String?) -> String? {
        guard let separator, !separator.isEmpty else { return whole }
        let spaces: Set<Character> = [" ", "\u{202F}", "\u{00A0}"]
        let groups =
            separator.allSatisfy(spaces.contains)
            ? whole.split(omittingEmptySubsequences: false, whereSeparator: spaces.contains)
                .map(String.init)
            : whole.components(separatedBy: separator)
        guard groups.count > 1 else { return whole }
        // India groups by two above the thousands.
        guard (1...3).contains(groups[0].count), groups[groups.count - 1].count == 3,
            groups.dropFirst().dropLast().allSatisfy({ (2...3).contains($0.count) })
        else { return nil }
        return groups.joined()
    }
    static func parse(_ text: String, locale: String) -> Double? {
        let formatter = formatter(locale)
        var normalized = text.trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: formatter.minusSign, with: "-")
        let zeroText = formatter.zeroSymbol ?? formatter.string(from: 0)
        if let zeroScalar = zeroText?.unicodeScalars.first, zeroScalar != "0" {
            for digit in 0..<10 {
                if let localized = UnicodeScalar(zeroScalar.value + UInt32(digit)) {
                    normalized = normalized.replacingOccurrences(
                        of: String(localized), with: String(digit))
                }
            }
        }
        var sign = ""
        if let first = normalized.first, first == "-" || first == "+" {
            sign = String(normalized.removeFirst())
        }
        var parts = normalized.components(separatedBy: formatter.decimalSeparator)
        guard parts.count <= 2, let whole = ungroup(parts[0], by: formatter.groupingSeparator)
        else { return nil }
        parts[0] = whole
        normalized = sign + parts.joined(separator: ".")
        guard
            normalized.range(
                of: "^[+-]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)$", options: .regularExpression)
                != nil,
            let value = Double(normalized), value.isFinite
        else { return nil }
        return value == 0 ? 0 : value
    }
    private var text: Binding<String> {
        Binding(
            get: { source == value ? draft : Self.format(value, locale: locale) },
            set: { next in
                draft = next
                if next.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    source = nil
                    value = nil
                } else if let parsed = Self.parse(next, locale: locale) {
                    source = parsed
                    value = parsed
                }
            })
    }
    private func notifyCommit(_ next: Double?) {
        if next != committed {
            committed = next
            onCommit?(next)
        }
    }
    static func resolveCommit(
        _ text: String, fallback: Double?, min: Double?, max: Double?, locale: String
    ) -> Double? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        let current = trimmed.isEmpty ? nil : parse(trimmed, locale: locale) ?? fallback
        return current.map { Swift.max(min ?? -.infinity, Swift.min(max ?? .infinity, $0)) }
    }
    private func commit() {
        let next = Self.resolveCommit(
            text.wrappedValue, fallback: value, min: min, max: max, locale: locale)
        source = next
        draft = Self.format(next, locale: locale)
        value = next
        notifyCommit(next)
    }
    private func move(_ direction: Double) {
        let raw = value.map { $0 + direction * step } ?? 0
        let rounded =
            Double(String(format: "%.15g", locale: Locale(identifier: "en_US_POSIX"), raw)) ?? raw
        let next = Swift.max(min ?? -.infinity, Swift.min(max ?? .infinity, rounded))
        source = next
        draft = Self.format(next, locale: locale)
        value = next
        notifyCommit(next)
    }
    public var body: some View {
        EntryField(
            label: label, text: text, description: description, error: error, disabled: disabled,
            traits: TextInputTraits(
                keyboardType: (min ?? -.infinity) < 0 ? .numbersAndPunctuation : .decimalPad,
                autocapitalization: .none, autocorrection: .no, returnKeyType: .done),
            onCommit: commit,
            leading: {
                AcmeIconButton(
                    icon: .minus, label: decrementLabel ?? labels.decrement, variant: .ghost,
                    size: .md, disabled: disabled || (value != nil && min != nil && value! <= min!)
                ) { move(-1) }
            },
            trailing: {
                AcmeIconButton(
                    icon: .plus, label: incrementLabel ?? labels.increment, variant: .ghost,
                    size: .md, disabled: disabled || (value != nil && max != nil && value! >= max!)
                ) { move(1) }
            }
        )
        .onChange(of: value) { _, next in
            if next != source {
                source = next
                draft = Self.format(next, locale: locale)
                committed = next
            }
        }
        .onChange(of: locale) { _, next in
            draft = Self.format(value, locale: next)
            source = value
        }
    }
}
