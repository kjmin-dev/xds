import SwiftUI
import UIKit
import XCTest

@testable import AcmeUI

@MainActor
final class AgentComponentsTests: XCTestCase {
    private let korean = ComponentLabels(
        approved: "승인됨", assistant: "어시스턴트", edited: "수정됨", model: "모델", rejected: "거부됨",
        riskHigh: "높은 위험", riskLow: "낮은 위험", riskMedium: "보통 위험", statusError: "오류",
        statusPending: "대기 중", statusRunning: "실행 중", statusSuccess: "성공",
        stepProgress: "{length}단계 중 {index}단계", system: "시스템", toolInput: "입력",
        toolOutput: "출력", user: "사용자")

    private func texts(_ content: some View) -> [String] {
        HostedView(AcmeTheme { AcmeLabels(korean) { content } })
            .elements.compactMap(\.accessibilityLabel)
    }

    // MARK: Labels

    func testApprovalNamesItsRiskAndStatusInTheAppsWords() {
        for (tone, risk) in [
            (AcmeAgentApprovalTone.low, "낮은 위험"), (.medium, "보통 위험"), (.high, "높은 위험"),
        ] {
            XCTAssertTrue(texts(AcmeAgentApproval(title: "Run", tone: tone)).contains(risk))
        }
        for (status, name) in [
            (AcmeAgentApprovalStatus.pending, "대기 중"), (.approved, "승인됨"), (.rejected, "거부됨"),
            (.edited, "수정됨"),
        ] {
            XCTAssertTrue(texts(AcmeAgentApproval(title: "Run", status: status)).contains(name))
        }
    }

    func testMessageAndToolCallNameTheirPartsInTheAppsWords() {
        for (role, name) in [
            (AcmeMessageRole.user, "사용자"), (.assistant, "어시스턴트"), (.system, "시스템"),
        ] {
            XCTAssertTrue(texts(AcmeMessage(role: role, content: "Hi")).contains(name))
        }
        let branches = AcmeMessage(
            role: .user, content: "Hi", branchIndex: 0, branchCount: 3, onBranchChange: { _ in })
        XCTAssertTrue(texts(branches).contains("3단계 중 1단계"))

        for (status, name) in [
            (AcmeToolCallStatus.pending, "대기 중"), (.running, "실행 중"), (.success, "성공"),
            (.error, "오류"),
        ] {
            let call = AcmeToolCall(
                name: "search", status: status, input: "{}", output: "[]", defaultOpen: true)
            let said = texts(call)
            XCTAssertTrue(said.contains("search, \(name)"), "\(said)")
            XCTAssertTrue(said.contains("입력"))
            XCTAssertTrue(said.contains("출력"))
        }
    }

    // MARK: DiffView

    // behavior: DiffView.splitPairsChanges
    func testASplitDiffPairsWhatChangedAndKeepsTheRestLevel() {
        let lines = [
            AcmeDiffLine(type: .removed, content: "a"), AcmeDiffLine(type: .removed, content: "b"),
            AcmeDiffLine(type: .added, content: "c"), AcmeDiffLine(type: .context, content: "d"),
            AcmeDiffLine(type: .added, content: "e"), AcmeDiffLine(type: .removed, content: "f"),
        ]
        let rows = AcmeDiffView.splitRows(lines)
        XCTAssertEqual(rows.map { $0.left?.content ?? "" }, ["a", "b", "d", "", "f"])
        XCTAssertEqual(rows.map { $0.right?.content ?? "" }, ["c", "", "d", "e", ""])
        // Nothing scrolls sideways: a long line wraps in its half.
        for (layout, scrolls) in [(AcmeDiffViewLayout.split, 0), (.unified, 1)] {
            let hosted = HostedView(AcmeTheme { AcmeDiffView(label: "Change", lines: lines, layout: layout) })
            XCTAssertEqual(hosted.views(UIScrollView.self).count, scrolls)
        }
    }

    // MARK: Message

    func testActionsOfAMessageStayInItWithTheCounterOnOneLine() throws {
        for width in [390.0, 350, 300] {
            let hosted = HostedView(
                AcmeTheme {
                    AcmeMessage(
                        role: .assistant, content: "Hi", branchIndex: 0, branchCount: 2,
                        onBranchChange: { _ in }, onCopy: {}, onRegenerate: {}, onFeedback: { _ in }
                    )
                },
                width: width)
            let counter = try XCTUnwrap(hosted.element("Step 1 of 2")).accessibilityFrame
            XCTAssertLessThan(counter.height, 25, "at \(width)")
            for label in ["Previous branch", "Copy", "Not helpful"] {
                let frame = try XCTUnwrap(hosted.element(label), label).accessibilityFrame
                XCTAssertGreaterThanOrEqual(frame.minX, 0, "\(label) at \(width)")
                XCTAssertLessThanOrEqual(frame.maxX, width, "\(label) at \(width)")
            }
        }
    }

    func testApprovalShowsItsWholeDescription() throws {
        let description = "Adds an index on sessions(updated_at) to production."
        let hosted = HostedView(
            AcmeTheme {
                AcmeAgentApproval(
                    title: "Apply database migration", description: description,
                    details: "CREATE INDEX CONCURRENTLY idx_sessions_updated ON sessions(updated_at);",
                    onApprove: {}, onReject: {}
                )
                // Less than it needs, as a stack may offer it first.
                .frame(height: 160)
            })
        XCTAssertGreaterThan(try XCTUnwrap(hosted.element(description)).accessibilityFrame.height, 30)
    }

    // behavior: Message.animatesStreaming
    func testCursorPulsesWhileStreamingAndIsStillUnderReducedMotion() throws {
        func hosted(streaming: Bool, motion: MotionPreference) -> HostedView {
            HostedView(
                AcmeTheme(motion: motion) {
                    AcmeMessage(role: .assistant, content: "Thinking about it", streaming: streaming)
                }
            )
        }
        func looks(_ hosted: HostedView) -> Set<[Float]> {
            Set((0..<6).map { _ in hosted.settle(0.13); return hosted.opacities })
        }
        XCTAssertGreaterThan(looks(hosted(streaming: true, motion: .standard)).count, 3)
        let still = hosted(streaming: true, motion: .reduced)
        XCTAssertEqual(looks(still).count, 1)
        let complete = hosted(streaming: false, motion: .standard)
        XCTAssertEqual(looks(complete).count, 1)
        XCTAssertNotEqual(
            still.image(of: still.window.bounds), complete.image(of: complete.window.bounds),
            "the cursor is there under reduced motion")
    }

    // MARK: Reasoning

    @MainActor
    @Observable
    final class Stream {
        var runs = true
    }

    private struct ReasoningHost: View {
        let stream: Stream

        var body: some View {
            AcmeReasoning(steps: [], streaming: stream.runs)
        }
    }

    // behavior: Reasoning.countsElapsed
    func testReasoningCountsSecondsWhileItStreamsAndKeepsTheLast() {
        let stream = Stream()
        let hosted = HostedView(AcmeTheme { ReasoningHost(stream: stream) })
        func time() -> String? { hosted.element("Reasoning")?.accessibilityValue }
        XCTAssertEqual(time(), "0s")
        hosted.settle(2.2)
        let counted = time()
        XCTAssertTrue(["2s", "3s"].contains(counted), "\(counted ?? "nothing")")

        stream.runs = false
        hosted.settle(1.5)
        XCTAssertEqual(time(), counted)
    }

    func testReasoningStepsSayTheirStatusInTheAppsWords() {
        let steps = [
            AcmeReasoningStep(id: "1", label: "Read", detail: "Two files.", status: .done),
            AcmeReasoningStep(id: "2", label: "Compare", status: .running),
            AcmeReasoningStep(id: "3", label: "Answer", status: .pending),
        ]
        let said = texts(AcmeReasoning(steps: steps, defaultOpen: true))
        XCTAssertEqual(
            said.filter { $0.hasPrefix("Read") || $0.hasPrefix("Compare") || $0.hasPrefix("Answer") },
            ["Read, 성공, Two files.", "Compare, 실행 중", "Answer, 대기 중"], "\(said)")
    }

    func testElapsedSecondsStartOverWithTheNextStream() async throws {
        let elapsed = ElapsedSeconds()
        XCTAssertNil(elapsed.seconds)
        let first = Task { await elapsed.count(beat: .milliseconds(40)) }
        try await Task.sleep(for: .milliseconds(250))
        first.cancel()
        await first.value
        let counted = try XCTUnwrap(elapsed.seconds)
        XCTAssertGreaterThanOrEqual(counted, 3)

        elapsed.end()
        XCTAssertEqual(elapsed.seconds, counted)
        let second = Task { await elapsed.count(beat: .seconds(60)) }
        try await Task.sleep(for: .milliseconds(50))
        XCTAssertEqual(elapsed.seconds, 0)
        second.cancel()
    }

    // MARK: Sources

    // behavior: Sources.previewsCitation
    func testCitationShowsItsSourceInASheetAndAPressSelectsIt() throws {
        var selected: [String] = []
        let items = [
            AcmeSourceItem(
                id: "wcag", title: "Contrast", url: "https://www.w3.org/TR/WCAG21/",
                snippet: "At least 4.5 to 1."),
            AcmeSourceItem(id: "note", title: "A note"),
        ]
        let hosted = HostedView(
            // Out of the row they scroll in, whose elements only VoiceOver itself is told of.
            AcmeTheme {
                VStack {
                    ForEach(items) { item in
                        SourceCitation(index: item.id == "wcag" ? 1 : 2, item: item) {
                            selected.append($0)
                        }
                    }
                }
            }
                .environment(\.acmeInlineOverlays, true))
        XCTAssertNil(hosted.element("At least 4.5 to 1."))

        try hosted.press("1, Contrast, w3.org")
        XCTAssertEqual(selected, ["wcag"])
        XCTAssertNil(hosted.element("At least 4.5 to 1."))

        try hosted.perform("Preview", on: "1, Contrast, w3.org")
        XCTAssertNotNil(hosted.element("Contrast"))
        XCTAssertNotNil(hosted.element("w3.org"))
        XCTAssertNotNil(hosted.element("At least 4.5 to 1."))
        XCTAssertEqual(selected, ["wcag"])

        // Nothing to show but the title, which the citation says already.
        XCTAssertEqual(hosted.element("2, A note")?.accessibilityCustomActions ?? [], [])
    }

    // MARK: PromptInput

    @MainActor
    @Observable
    final class Prompt {
        var value = ""
        var triggers: [[String]] = []
        @ObservationIgnored var transform: (String) -> String = { $0 }
    }

    private struct PromptHost: View {
        @Bindable var prompt: Prompt

        var body: some View {
            AcmePromptInput(
                label: "Message",
                value: Binding(get: { prompt.value }, set: { prompt.value = prompt.transform($0) }),
                placeholder: "Ask",
                models: [AcmePromptOption(value: "s", label: "Small")],
                model: "s",
                onModelChange: { _ in },
                onTrigger: { prompt.triggers.append([$0, $1]) }
            )
            .padding()
        }
    }

    private func prompt(_ prompt: Prompt) throws -> (HostedView, UITextView) {
        let hosted = HostedView(AcmeTheme { AcmeLabels(korean) { PromptHost(prompt: prompt) } })
        return (hosted, try XCTUnwrap(hosted.views(UITextView.self).first))
    }

    // behavior: PromptInput.entersText
    func testTypingReportsTheValueAndTheAppDoesNotMoveTheCaret() throws {
        let model = Prompt()
        let (hosted, field) = try prompt(model)
        field.insertText("hello world")
        hosted.settle()
        XCTAssertEqual(model.value, "hello world")

        // In the middle, with an app that changes the text before the caret as it is typed.
        model.transform = { $0.replacingOccurrences(of: ":)", with: "\u{1F642}") }
        field.selectedRange = NSRange(location: 5, length: 0)
        field.insertText(":")
        field.insertText(")")
        hosted.settle()
        XCTAssertEqual(field.text, "hello\u{1F642} world")
        XCTAssertEqual(field.selectedRange, NSRange(location: 7, length: 0))
        field.insertText("!")
        hosted.settle()
        XCTAssertEqual(model.value, "hello\u{1F642}! world")

        // What an input method composes stays its own until it is done.
        field.setMarkedText("ㅎ", selectedRange: NSRange(location: 1, length: 0))
        hosted.settle()
        XCTAssertNotNil(field.markedTextRange)
        XCTAssertEqual(field.accessibilityLabel, "Message")
    }

    // behavior: PromptInput.growsWithText
    func testFieldGrowsFromTwoLinesToEightThenScrolls() throws {
        let model = Prompt()
        let (hosted, field) = try prompt(model)
        let line = try XCTUnwrap(field.font).lineHeight
        XCTAssertEqual(field.bounds.height, 2 * line, accuracy: 1)
        for lines in [2, 3, 5, 8, 12] {
            model.value = (1...lines).map { "Line \($0)" }.joined(separator: "\n")
            hosted.settle()
            XCTAssertEqual(field.bounds.height, CGFloat(min(lines, 8)) * line, accuracy: 2, "\(lines)")
        }
        XCTAssertGreaterThan(field.contentSize.height, field.bounds.height + line)
        model.value = ""
        hosted.settle()
        XCTAssertEqual(field.bounds.height, 2 * line, accuracy: 1)
    }

    // behavior: PromptInput.reportsTriggers
    func testTriggersAreReadBeforeTheCaret() throws {
        let model = Prompt()
        let (hosted, field) = try prompt(model)
        field.insertText("ask @an")
        XCTAssertEqual(model.triggers.last, ["@", "an"])
        hosted.settle()

        // Not from the end of the value.
        model.triggers = []
        field.selectedRange = NSRange(location: 0, length: 0)
        field.insertText("/")
        XCTAssertEqual(model.triggers, [["/", ""]])
        field.insertText("s")
        XCTAssertEqual(model.triggers.last, ["/", "s"])

        model.triggers = []
        field.insertText("um ")
        XCTAssertEqual(model.triggers, [])
        field.insertText("me@home")
        XCTAssertEqual(model.triggers, [], "in the middle of a word")
    }

    func testModelChoiceIsNamed() throws {
        let (hosted, _) = try prompt(Prompt())
        XCTAssertEqual(hosted.element("모델")?.accessibilityValue, "Small")
    }
}
