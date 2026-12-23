import AcmeUI
import Foundation
import XCTest

/// Holds `Defaults.swift` and `Labels.swift` strictly to `design/components.json`.
final class ContractTests: XCTestCase {
    private static let enumeratedOptions = ["variant", "size", "tone", "shape", "ratio", "layout"]

    private func repoRoot(filePath: StaticString = #filePath) -> URL {
        // Tests live at `<root>/swift/ui/Tests/AcmeUITests/ContractTests.swift`.
        URL(fileURLWithPath: "\(filePath)")
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
    }

    private func loadContract() throws -> [String: Any] {
        let url = repoRoot().appendingPathComponent("design/components.json")
        let data = try Data(contentsOf: url)
        let json = try JSONSerialization.jsonObject(with: data)
        guard let dict = json as? [String: Any] else {
            throw XCTSkip("design/components.json is not a JSON object")
        }
        return dict
    }

    func testEveryEnumeratedOptionOfSwiftUIComponentHasDefault() throws {
        let contract = try loadContract()
        guard let components = contract["components"] as? [[String: Any]] else {
            XCTFail("design/components.json has no components list")
            return
        }

        var expected: [String: [String]] = [:]
        for component in components {
            guard
                let name = component["name"] as? String,
                let clients = component["clients"] as? [String: Any],
                let options = component["options"] as? [String: Any]
            else { continue }
            guard clients["ios-swiftui"] != nil else { continue }
            let listed = Self.enumeratedOptions.filter { options[$0] is [Any] }.sorted()
            if !listed.isEmpty {
                expected[name] = listed
            }
        }
        XCTAssertFalse(expected.isEmpty, "design/components.json has no ios-swiftui entries")

        let defaultsUrl = repoRoot().appendingPathComponent("swift/ui/Sources/AcmeUI/Theme/Defaults.swift")
        let source = try String(contentsOf: defaultsUrl, encoding: .utf8)

        let structRegex = try NSRegularExpression(
            pattern: #"public struct (\w+)Defaults: Sendable, Equatable \{(.*?)\n\}"#,
            options: [.dotMatchesLineSeparators]
        )
        let propRegex = try NSRegularExpression(pattern: #"public var (\w+): \w+\?"#)

        var actual: [String: [String]] = [:]
        let nsSource = source as NSString
        for match in structRegex.matches(in: source, range: NSRange(location: 0, length: nsSource.length)) {
            let componentName = nsSource.substring(with: match.range(at: 1))
            if componentName == "Component" { continue }
            let body = nsSource.substring(with: match.range(at: 2))
            let nsBody = body as NSString
            let props = propRegex.matches(in: body, range: NSRange(location: 0, length: nsBody.length))
                .map { nsBody.substring(with: $0.range(at: 1)) }
                .sorted()
            actual[componentName] = props
        }

        XCTAssertEqual(actual, expected)
    }

    func testBuiltInLabelsMatchContractAndEnglishDefaults() throws {
        let contract = try loadContract()
        guard let labels = contract["labels"] as? [String: Any] else {
            XCTFail("design/components.json has no labels map")
            return
        }

        var expected: [String: String] = [:]
        for (key, value) in labels {
            guard !key.hasPrefix("$"),
                let entry = value as? [String: Any],
                let english = entry["default"] as? String
            else { continue }
            expected[key] = english
        }

        XCTAssertEqual(BuiltInLabels.english.dictionary, expected)
    }

    func testEveryComponentIsInTheDesignPreview() throws {
        let components = try XCTUnwrap(try loadContract()["components"] as? [[String: Any]])
        let preview = repoRoot().appendingPathComponent("swift/ui/Sources/AcmeUIPreview")
        let files = try XCTUnwrap(FileManager.default.enumerator(at: preview, includingPropertiesForKeys: nil))
        let source = try files.compactMap { $0 as? URL }.filter { $0.pathExtension == "swift" }
            .map { try String(contentsOf: $0, encoding: .utf8) }.joined()
        let missing = components.compactMap { component -> String? in
            let client = (component["clients"] as? [String: [String: Any]])?["ios-swiftui"]
            guard let symbol = client?["symbol"] as? String else { return nil }
            let use = #"\b\#(symbol)(Overlay|List|MonthGrid|CalendarContent|Banner)?\s*[({]"#
            return source.range(of: use, options: .regularExpression) == nil ? symbol : nil
        }
        XCTAssertEqual(missing, [])
    }

    func testContractLabelsAreInAlphabeticalOrder() throws {
        let url = repoRoot().appendingPathComponent("design/components.json")
        let text = try String(contentsOf: url, encoding: .utf8)
        guard let labelsRange = text.range(of: "\"labels\": {") else {
            XCTFail("design/components.json has no labels section")
            return
        }
        let tail = String(text[labelsRange.upperBound...])
        let keyRegex = try NSRegularExpression(pattern: #"\n {4}"([^$"][^"]*)": \{"#)
        let nsTail = tail as NSString
        let keys = keyRegex.matches(in: tail, range: NSRange(location: 0, length: nsTail.length))
            .map { nsTail.substring(with: $0.range(at: 1)) }
        XCTAssertFalse(keys.isEmpty)
        XCTAssertEqual(keys, keys.sorted(), "keep `labels` keys in alphabetical order")
    }

    @MainActor
    func testBuiltInLocalePresetsResolveBcp47TagsAndDirection() {
        XCTAssertEqual(LabelLocale.fromTag("ko-KR"), .ko)
        XCTAssertEqual(LabelLocale.fromTag("zh-CN"), .zhHans)
        XCTAssertEqual(LabelLocale.fromTag("zh-TW"), .en)
        XCTAssertEqual(LabelLocale.fromTag("ar-SA"), .ar)
        XCTAssertEqual(LabelLocale.fromTag("unknown"), .en)
        XCTAssertEqual(LabelLocale.ar.direction, .rtl)
        XCTAssertEqual(LabelLocale.ko.direction, .ltr)
        XCTAssertEqual(BuiltInLabels.forLocale("en"), .english)
        XCTAssertEqual(BuiltInLabels.forLocale("ko-KR").close, "닫기")
        XCTAssertEqual(BuiltInLabels.forLocale("ar-SA").close, "إغلاق")
        XCTAssertEqual(ComponentLabels.forLocale(Locale(identifier: "ja_JP")).close, "閉じる")
        _ = AcmeLabels(locale: "ar-SA", applyDirection: true) { AcmeText("RTL") }
    }
}
