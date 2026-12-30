@testable import AcmeUI
import SwiftUI
import XCTest

@MainActor
final class CodeBlockTests: XCTestCase {
    private struct Cases: Decodable {
        struct Case: Decodable {
            let language: String
            let code: String
            let tokens: [[String]]
        }

        let cases: [Case]
    }

    // behavior: CodeBlock.highlightsCode
    func testThePartsOfCodeAreFoundAsInTheCasesEveryClientIsHeldTo() throws {
        let file = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent()
            .appendingPathComponent("../../../../design/language-cases.json")
        for example in try JSONDecoder().decode(Cases.self, from: Data(contentsOf: file)).cases {
            let pieces = CodeToken.pieces(of: example.code, language: example.language)
            let found = pieces.compactMap { piece in piece.kind.map { [$0.rawValue, piece.text] } }
            XCTAssertEqual(found, example.tokens, "\(example.language): \(example.code)")
            XCTAssertEqual(pieces.map(\.text).joined(), example.code)
        }
    }

    // behavior: CodeBlock.highlightsCode
    func testEachPartIsInItsColor() {
        let colors = defaultTheme.colors(for: .light)
        let text = AcmeCodeBlock.attributed("let a = 1", language: "swift", colors: colors)
        XCTAssertEqual(text.runs.map(\.foregroundColor), [
            colors.codeBlockKeyword, colors.textPrimary, colors.codeBlockNumber,
        ])
    }

    /// How many texts of a view can be selected. UIKit shows no sign of it in the views it makes of
    /// a SwiftUI text, so the type of the view's body is what says so.
    private func selectable(_ view: some View) -> Int {
        String(reflecting: type(of: view.body)).components(separatedBy: "EnabledTextSelectability").count - 1
    }

    // behavior: CodeBlock.selectsText
    func testTheCodeIsSelectedWithoutTheNumbersOfItsLines() {
        XCTAssertEqual(selectable(AcmeCodeBlock(code: "let a = 1\nlet b = 2", showLineNumbers: true)), 1)
    }

    // behavior: Message.selectsText
    func testTheTextOfAMessageIsSelected() {
        XCTAssertEqual(selectable(AcmeMessage(role: .assistant, content: "Two of the checks failed.")), 1)
    }
}
