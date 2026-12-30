@testable import AcmeUI
import SwiftUI
import XCTest

@MainActor
final class MessageMarkdownTests: XCTestCase {
    private let markdown = """
        ## What failed

        Two checks **failed** in [the *web* suite](https://xds.dev/runs/1):

        3. `build`, on ~~Tuesday~~ today
        4. `test`
           - in Safari

        > Try it again.

        ```sh
        pnpm test
        ```

        | Check | Time |
        | --- | --: |
        | build | 12 |

        ---

        <img src=x> ![A chart](https://xds.dev/chart.png) [no](javascript:alert(1))
        """

    // MARK: The reader

    /// The blocks as `design/markdown-cases.json` writes them.
    private func written(_ blocks: [MarkdownBlock]) -> [[String: Any]] {
        blocks.map { block in
            switch block {
            case let .paragraph(runs): ["type": "paragraph", "runs": written(runs)]
            case let .heading(level, runs): ["type": "heading", "level": level, "runs": written(runs)]
            case let .code(language, text):
                ["type": "code", "text": text].merging(language.map { ["language": $0] } ?? [:]) { $1 }
            case let .quote(blocks): ["type": "quote", "blocks": written(blocks)]
            case let .list(start, items):
                ["type": "list", "items": items.map(written)].merging(start.map { ["start": $0] } ?? [:]) { $1 }
            case .rule: ["type": "rule"]
            case let .table(ends, header, rows):
                ["type": "table", "align": ends.map { $0 ? "end" : "start" }, "header": header, "rows": rows]
            }
        }
    }

    private func written(_ runs: [MarkdownRun]) -> [[String: Any]] {
        runs.map { run in
            var written: [String: Any] = ["text": run.text]
            if run.bold { written["bold"] = true }
            if run.italic { written["italic"] = true }
            if run.strike { written["strike"] = true }
            if run.code { written["code"] = true }
            written["href"] = run.href
            return written
        }
    }

    // behavior: Message.drawsMarkdown
    func testTheBlocksOfAMessageAreThoseOfTheCasesEveryClientIsHeldTo() throws {
        let file = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent()
            .appendingPathComponent("../../../../design/markdown-cases.json")
        let json = try JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any]
        let cases = try XCTUnwrap(json?["cases"] as? [[String: Any]])
        XCTAssertFalse(cases.isEmpty)
        for example in cases {
            let name = try XCTUnwrap(example["name"] as? String)
            let blocks = markdownBlocks(try XCTUnwrap(example["markdown"] as? String, name))
            XCTAssertEqual(written(blocks) as NSArray, example["blocks"] as? NSArray, name)
            XCTAssertEqual(markdownText(blocks), example["text"] as? String, name)
        }
    }

    // behavior: Message.opensSafeLinks
    func testNoAddressRunsAScriptWhateverItIsWrittenAs() {
        for text in [
            "[a](javascript:alert(1))", "[a](JavaScript:alert)", "[a](\tjavascript:alert)", "[a](data:text/html,x)",
            "[a](file:///etc/passwd)", "[a](//evil.example)", "[a](/admin)", "<javascript:alert(1)>",
            "![a](data:image/png;base64,x)",
        ] {
            guard case let .paragraph(runs) = markdownBlocks(text).first else {
                XCTFail(text)
                continue
            }
            XCTAssertTrue(runs.allSatisfy { $0.href == nil }, text)
        }
    }

    private func depth(_ blocks: [MarkdownBlock]) -> Int {
        blocks.map { block in
            switch block {
            case let .quote(blocks): 1 + depth(blocks)
            case let .list(_, items): 1 + (items.map(depth).max() ?? 0)
            default: 0
            }
        }
        .max() ?? 0
    }

    func testWhatNoPersonWritesIsReadInNoTimeAndNoDeeperThanItCanBeDrawn() {
        func many(_ piece: String) -> String { String(repeating: piece, count: 20_000) }
        let start = ContinuousClock.now
        for piece in ["*a ", "`a ``b ", "[", ">", "**__", "- ", "|-", "# ", "[a](", "~~a ", "1. "] {
            XCTAssertLessThanOrEqual(depth(markdownBlocks(many(piece))), 8, piece)
        }
        for text in [
            "```\(many("a"))`", "```\(many(" "))`", "\(many("~"))a`", "` \(many("a"))`", "|\n-\(many(" "))x",
            "\(many("|a"))\n\(many("|-"))\n\(many("|\n"))",
        ] {
            XCTAssertFalse(markdownBlocks(text).isEmpty)
        }
        let took = ContinuousClock.now - start
        XCTAssertLessThan(took, .seconds(5), "it took \(took)")
    }

    // MARK: The message

    private func message(
        _ content: String, streaming: Bool = false, onLinkPress: ((String) -> Void)? = nil
    ) -> some View {
        AcmeTheme(motion: .reduced) {
            AcmeMessage(
                role: .assistant, content: content, markdown: true, streaming: streaming, onLinkPress: onLinkPress)
        }
    }

    /// What of a text is drawn in a way, as UIKit tells assistive technology of it.
    private func pieces(
        of element: NSObject, where token: String, is wanted: (Any?) -> Bool = { $0 != nil }
    ) -> [String] {
        guard let text = element.accessibilityAttributedLabel else { return [] }
        var found: [String] = []
        text.enumerateAttribute(
            NSAttributedString.Key("UIAccessibilityToken\(token)"), in: NSRange(location: 0, length: text.length)
        ) { value, range, _ in
            if wanted(value) { found.append(text.attributedSubstring(from: range).string) }
        }
        return found
    }

    /// The links of a text as VoiceOver goes through them, each with the traits it says.
    private func links(in element: NSObject) -> [String: UIAccessibilityTraits] {
        var found: [String: UIAccessibilityTraits] = [:]
        for rotor in element.accessibilityCustomRotors ?? [] where rotor.systemRotorType == .link {
            let predicate = UIAccessibilityCustomRotorSearchPredicate()
            predicate.searchDirection = .next
            predicate.currentItem = UIAccessibilityCustomRotorItemResult(targetElement: element, targetRange: nil)
            while found.count < 10, let link = rotor.itemSearchBlock(predicate) {
                guard let target = link.targetElement as? NSObject else { break }
                found[target.accessibilityLabel ?? "-"] = target.accessibilityTraits
                predicate.currentItem = link
            }
        }
        return found
    }

    // behavior: Message.drawsMarkdown
    func testInMarkdownEachBlockAndMarkIsDrawnAsWhatItStandsFor() throws {
        let view = HostedView(message(markdown))
        func element(_ label: String) throws -> NSObject { try XCTUnwrap(view.element(label), label) }
        XCTAssertTrue(try element("What failed").accessibilityTraits.contains(.header))
        // The pieces of a paragraph are one text.
        let paragraph = try element("Two checks failed in the web suite:")
        func named(_ part: String) -> (Any?) -> Bool { { ($0 as? String)?.contains(part) == true } }
        XCTAssertEqual(pieces(of: paragraph, where: "FontName", is: named("Semibold")), ["failed"])
        XCTAssertEqual(pieces(of: paragraph, where: "FontName", is: named("Italic")), ["web"])
        let item = try element("build, on Tuesday today")
        XCTAssertEqual(pieces(of: item, where: "FontName", is: named("Monospaced")), ["build"])
        XCTAssertEqual(pieces(of: item, where: "Strikethrough"), ["Tuesday"])
        for label in ["3.", "4.", "Try it again.", "sh", "<img src=x> A chart no"] {
            XCTAssertNotNil(view.element(label), label)
        }
        // The code and the table each scroll sideways on their own.
        XCTAssertEqual(view.scrollViews.count, 2)
        // A list in a list is further in, and the dot before it says nothing.
        XCTAssertGreaterThan(try element("in Safari").accessibilityFrame.minX, try element("test").accessibilityFrame.minX)
        XCTAssertNil(view.element("•"))
    }

    func testWithoutItTheMarksAreDrawnAsTheyAreWritten() {
        let view = HostedView(AcmeTheme { AcmeMessage(role: .user, content: "**as** written") })
        XCTAssertNotNil(view.element("**as** written"))
    }

    // behavior: Message.opensSafeLinks
    func testALinkOpensASafeAddressAloneInTheAppWhereItAsksForIt() throws {
        let view = HostedView(message(markdown))
        let paragraph = try XCTUnwrap(view.element("Two checks failed in the web suite:"))
        XCTAssertEqual(links(in: paragraph), ["the web suite": .link])
        XCTAssertEqual(links(in: try XCTUnwrap(view.element("<img src=x> A chart no"))), ["A chart": .link])

        // A link of a text opens with the action of its environment, which is the app's here.
        var pressed: [String] = []
        let address = "https://xds.dev/검사?a=1|2"
        let message = MarkdownMessage(
            blocks: markdownBlocks("- See [it](\(address))"), color: .primary, streaming: false,
            onLinkPress: { pressed.append($0) })
        let action = Mirror(reflecting: message.body).descendant("modifier", "value") as? OpenURLAction
        let open = try XCTUnwrap(action, "the message sets how its links open")
        open(try XCTUnwrap(URL(string: address)))
        XCTAssertEqual(pressed, [address], "as it is written")
    }

    // behavior: Message.selectsText
    func testTheTextOfAMessageInMarkdownIsSelected() {
        let line = MarkdownLine(
            runs: [MarkdownRun(text: "Two")], token: defaultTheme.typography.body, color: .primary, streaming: false)
        XCTAssertTrue(String(reflecting: type(of: line.body)).contains("EnabledTextSelectability"))
    }

    // behavior: Message.drawsMarkdown
    func testAScreenReaderIsToldWhatANewMessageSaysWithoutItsMarks() {
        let message = AcmeMessage(role: .assistant, content: "**Two** checks\n\n- `build`", markdown: true)
        XCTAssertEqual(message.announcement, "Assistant: Two checks\nbuild")
    }

    // behavior: Message.drawsMarkdown
    func testItStreamsInWithItsCursorAtTheEnd() throws {
        func height(_ content: String, streaming: Bool) -> CGFloat {
            UIHostingController(rootView: message(content, streaming: streaming))
                .sizeThatFits(in: CGSize(width: 390, height: CGFloat.greatestFiniteMagnitude)).height
        }
        // A mark that is still open is text, and the cursor takes no line of its own after it.
        let arriving = "# Plan\n\n- Read the **first"
        XCTAssertEqual(height(arriving, streaming: true), height(arriving, streaming: false), accuracy: 0.5)
        let view = HostedView(message(arriving, streaming: true))
        XCTAssertNotNil(view.element("Read the **first"))
        XCTAssertNotEqual(
            view.image(of: view.window.bounds),
            HostedView(message(arriving)).image(of: view.window.bounds), "the cursor is there")
        // After code it has one.
        let code = "# Plan\n\n```ts\nconst"
        XCTAssertGreaterThan(height(code, streaming: true), height(code, streaming: false) + 10)
    }
}
