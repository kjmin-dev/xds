import Foundation
import XCTest

/// Verifies in both directions that every SwiftUI component's public `init` parameters match
/// `design/components.json` (`api.props`, `api.events`, per-client `names`, and `differences`).
final class ApiContractTests: XCTestCase {
    private static let clientId = "ios-swiftui"
    private static let clientInput = "touch"

    private func repositoryRoot(filePath: StaticString = #filePath) -> URL {
        // `<root>/swift/ui/Tests/AcmeUITests/ApiContractTests.swift`
        URL(fileURLWithPath: "\(filePath)")
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
    }

    func testEverySwiftUIComponentApiMatchesTheContract() throws {
        let root = repositoryRoot()
        let contractURL = root.appendingPathComponent("design/components.json")
        let data = try Data(contentsOf: contractURL)
        let json = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
        let components = try XCTUnwrap(json["components"] as? [[String: Any]])

        var problems: [String] = []
        var checkedCount = 0

        for component in components {
            guard
                let clients = component["clients"] as? [String: Any],
                let client = clients[Self.clientId] as? [String: Any],
                let name = component["name"] as? String,
                let source = client["source"] as? String,
                let symbol = client["symbol"] as? String
            else {
                continue
            }

            checkedCount += 1
            let sourceURL = root.appendingPathComponent(source)
            let sourceText = try String(contentsOf: sourceURL, encoding: .utf8)
            let parsed = extractSwiftInitApi(from: sourceText, symbol: symbol)
            if !parsed.found {
                problems.append("\(name) (\(symbol)): type declaration not found in \(source)")
                continue
            }

            let expected = expectedOptions(for: component, bindings: parsed.bindings)
            let missing = expected.subtracting(parsed.params).sorted()
            let extra = parsed.params.subtracting(expected).sorted()
            if !missing.isEmpty || !extra.isEmpty {
                problems.append("\(name) (\(symbol)): missing=\(missing), extra=\(extra)")
            }
        }

        XCTAssertGreaterThan(checkedCount, 0, "Expected at least one ios-swiftui component")
        XCTAssertTrue(
            problems.isEmpty,
            "SwiftUI component APIs differ from design/components.json:\n  " + problems.joined(separator: "\n  ")
        )
    }

    private func appliesToSwiftUI(_ difference: [String: Any]) -> Bool {
        if let clients = difference["clients"] as? [String] {
            return clients.contains(Self.clientId)
        }
        return (difference["input"] as? String) == Self.clientInput
    }

    private func expectedOnSwiftUI(component: [String: Any], option: String) -> Bool {
        guard let differences = component["differences"] as? [[String: Any]] else { return true }
        let restrictions = differences.filter { diff in
            (diff["kind"] as? String) == "only"
                && (diff["option"] as? String) == option
                && (diff["value"] == nil || diff["value"] is NSNull)
        }
        return restrictions.isEmpty || restrictions.contains(where: appliesToSwiftUI)
    }

    private func swiftName(canonical: String, entry: [String: Any]) -> String {
        if let names = entry["names"] as? [String: Any],
           let override = names[Self.clientId] as? String
        {
            return override
        }
        if canonical == "children" { return "content" }
        return canonical
    }

    private func expectedOptions(for component: [String: Any], bindings: Set<String>) -> Set<String> {
        guard let api = component["api"] as? [String: Any] else { return [] }
        var expected: Set<String> = []
        for section in ["props", "events"] {
            guard let entries = api[section] as? [String: [String: Any]] else { continue }
            for (canonical, entry) in entries {
                guard expectedOnSwiftUI(component: component, option: canonical) else { continue }
                // SwiftUI two-way `Binding<...>` parameters represent both state and its change callback.
                if canonical == "onChange",
                   bindings.contains("value")
                    || bindings.contains("checked")
                    || bindings.contains("expanded")
                    || bindings.contains("page")
                {
                    continue
                }
                if canonical == "onValuesChange", bindings.contains("values") { continue }
                if canonical == "onFilesChange", bindings.contains("files") { continue }
                if canonical == "onOpenChange", bindings.contains("open") { continue }
                expected.insert(swiftName(canonical: canonical, entry: entry))
            }
        }
        return expected
    }

    /// Scans every `public struct/class` and `extension` block for `symbol` and extracts all
    /// public initializer parameter names alongside which parameters are `Binding<...>`.
    private func extractSwiftInitApi(
        from source: String,
        symbol: String
    ) -> (found: Bool, params: Set<String>, bindings: Set<String>) {
        let escaped = NSRegularExpression.escapedPattern(for: symbol)
        let declPattern = #"(?:public\s+)?(?:struct|final\s+class|class|extension)\s+\#(escaped)\b"#
        guard let declRegex = try? NSRegularExpression(pattern: declPattern) else {
            return (false, [], [])
        }
        let nsSource = source as NSString
        let matches = declRegex.matches(in: source, range: NSRange(location: 0, length: nsSource.length))

        var found = false
        var params: Set<String> = []
        var bindings: Set<String> = []

        for match in matches {
            let header = nsSource.substring(with: match.range)
            let isPublicExtension = header.hasPrefix("public") && header.contains("extension")
            let isPublicType = header.hasPrefix("public") && !header.contains("extension")
            guard isPublicType || header.contains("extension") else { continue }

            let searchStart = match.range.location + match.range.length
            let openBraceRange = nsSource.range(
                of: "{",
                range: NSRange(location: searchStart, length: nsSource.length - searchStart)
            )
            guard openBraceRange.location != NSNotFound else { continue }

            guard let closeBraceOffset = matchingClosingBrace(in: nsSource, openAt: openBraceRange.location) else {
                continue
            }
            found = true
            let bodyRange = NSRange(
                location: openBraceRange.location + 1,
                length: closeBraceOffset - openBraceRange.location - 1
            )
            let body = nsSource.substring(with: bodyRange)

            // A call of `self.init(` declares nothing.
            let initPattern = isPublicExtension
                ? #"(?<![.\w])(?:public\s+)?(?:convenience\s+)?init\s*(?:<[^>]*>)?\s*\("#
                : #"\bpublic\s+(?:convenience\s+)?init\s*(?:<[^>]*>)?\s*\("#
            guard let initRegex = try? NSRegularExpression(pattern: initPattern) else { continue }
            let nsBody = body as NSString
            let initMatches = initRegex.matches(in: body, range: NSRange(location: 0, length: nsBody.length))

            for initMatch in initMatches {
                let openParen = initMatch.range.location + initMatch.range.length - 1
                guard let closeParen = matchingClosingParen(in: nsBody, openAt: openParen) else { continue }
                let paramList = nsBody.substring(
                    with: NSRange(location: openParen + 1, length: closeParen - openParen - 1)
                )
                for rawParam in splitTopLevelParameters(paramList) {
                    guard let parsed = parseParameter(rawParam) else { continue }
                    params.insert(parsed.name)
                    if parsed.isBinding {
                        bindings.insert(parsed.name)
                    }
                }
            }
        }

        return (found, params, bindings)
    }

    private func matchingClosingBrace(in text: NSString, openAt start: Int) -> Int? {
        var depth = 0
        var i = start
        while i < text.length {
            let ch = text.character(at: i)
            if ch == 123 { // '{'
                depth += 1
            } else if ch == 125 { // '}'
                depth -= 1
                if depth == 0 { return i }
            }
            i += 1
        }
        return nil
    }

    private func matchingClosingParen(in text: NSString, openAt start: Int) -> Int? {
        var depth = 0
        var i = start
        while i < text.length {
            let ch = text.character(at: i)
            if ch == 40 { // '('
                depth += 1
            } else if ch == 41 { // ')'
                depth -= 1
                if depth == 0 { return i }
            }
            i += 1
        }
        return nil
    }

    private func splitTopLevelParameters(_ list: String) -> [String] {
        let chars = Array(list)
        var parts: [String] = []
        var current = ""
        var depth = 0
        var i = 0
        while i < chars.count {
            let ch = chars[i]
            if ch == "-", i + 1 < chars.count, chars[i + 1] == ">" {
                current.append("->")
                i += 2
                continue
            }
            if ch == "(" || ch == "<" || ch == "[" {
                depth += 1
            } else if ch == ")" || ch == ">" || ch == "]" {
                depth -= 1
            } else if ch == ",", depth == 0 {
                parts.append(current)
                current = ""
                i += 1
                continue
            }
            current.append(ch)
            i += 1
        }
        if !current.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            parts.append(current)
        }
        return parts
    }

    private func parseParameter(_ raw: String) -> (name: String, isBinding: Bool)? {
        // Strip single-line comments and leading attributes (`@ViewBuilder`, `@escaping`, ...).
        let strippedComments = raw.replacingOccurrences(
            of: #"//[^\n]*"#,
            with: "",
            options: .regularExpression
        )
        let cleaned = strippedComments.replacingOccurrences(
            of: #"@\w+(?:\([^)]*\))?\s*"#,
            with: "",
            options: .regularExpression
        ).trimmingCharacters(in: .whitespacesAndNewlines)

        guard let colonIndex = cleaned.firstIndex(of: ":") else { return nil }
        let beforeColon = cleaned[..<colonIndex].trimmingCharacters(in: .whitespacesAndNewlines)
        let typePart = String(cleaned[cleaned.index(after: colonIndex)...])
        let tokens = beforeColon.split(whereSeparator: \.isWhitespace).map(String.init)
        guard !tokens.isEmpty else { return nil }

        let name = tokens[0] == "_" && tokens.count > 1 ? tokens[1] : tokens[0]
        let isBinding = typePart.range(of: #"\bBinding\s*<"#, options: .regularExpression) != nil
        return (name, isBinding)
    }
}
