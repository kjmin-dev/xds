import AcmeUI
import SwiftUI

private let findings = """
    ## What I found

    The **token validator** passes. Two *previews* differ, as [the run](https://xds.dev) says:

    1. `Table` has a new row
    2. `Badge` is ~~two~~ one pixel taller

    > Record them again if both are meant.

    ```sh
    pnpm test -- --update
    ```

    | Preview | Pixels |
    | --- | --: |
    | Table | 1,204 |
    | Badge | 36 |
    """

private let sources = [
    AcmeSourceItem(
        id: "wcag",
        title: "WCAG 2.1 Contrast Guidelines",
        url: "https://www.w3.org/TR/WCAG21/",
        domain: "w3.org",
        snippet: "Minimum contrast ratio of 4.5:1 for normal text."
    ),
    AcmeSourceItem(
        id: "dtcg",
        title: "Design Tokens Format Module",
        url: "https://tr.designtokens.org/format/",
        domain: "designtokens.org",
        snippet: "Standard JSON schema for design tokens."
    ),
]

struct Tier3Section: View {
    @State private var promptText = "Summarize the latest diff."
    @State private var selectedModel = "claude-sonnet"
    @State private var approvalStatus: AcmeAgentApprovalStatus = .pending
    @State private var messageFeedback: AcmeMessageFeedback? = .up
    @State private var branchIndex = 0
    @Environment(\.acmeTheme) private var theme

    var body: some View {
        PreviewSection("Tier 3 AI & Agentic Primitives") {
            VStack(alignment: .leading, spacing: theme.space.s5) {
                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("Conversation & Message", variant: .label, tone: .secondary)
                    AcmeMessage(
                        role: .user,
                        content: "Update the token build to validate contrast pairs.",
                        author: "You",
                        timestamp: "10:14 AM"
                    )
                    AcmeMessage(
                        role: .assistant,
                        content: "Added contrast pairs for approval, diff, and message tokens.",
                        timestamp: "10:14 AM",
                        branchIndex: branchIndex,
                        branchCount: 2,
                        feedback: messageFeedback,
                        onBranchChange: { branchIndex = $0 },
                        onCopy: {},
                        onRegenerate: {},
                        onFeedback: { messageFeedback = $0 }
                    )
                    AcmeMessage(role: .assistant, content: findings, markdown: true, timestamp: "10:15 AM")
                    LongConversationSpecimen()
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("Reasoning", variant: .label, tone: .secondary)
                    AcmeReasoning(
                        steps: [
                            AcmeReasoningStep(
                                id: "s1",
                                label: "Inspect token contract",
                                detail: "Verified approval, diff, and message groups.",
                                status: .done
                            ),
                            AcmeReasoningStep(
                                id: "s2",
                                label: "Run contrast checks",
                                detail: "All pairings meet WCAG AA.",
                                status: .done
                            ),
                        ],
                        summary: "2 steps",
                        durationMs: 1240,
                        defaultOpen: true
                    )
                    AcmeReasoning(
                        steps: [
                            AcmeReasoningStep(id: "s1", label: "Read the change", status: .running),
                            AcmeReasoningStep(id: "s2", label: "Write a summary", status: .pending),
                        ],
                        title: "Thinking",
                        streaming: true
                    )
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("ToolCall", variant: .label, tone: .secondary)
                    AcmeToolCall(
                        name: "run_contrast_check",
                        status: .success,
                        input: "{\"mode\": \"all\"}",
                        output: "{\"passed\": true, \"pairs\": 148}",
                        durationMs: 320,
                        defaultOpen: true
                    )
                    AcmeToolCall(name: "search_docs", status: .running)
                    AcmeToolCall(name: "read_file", status: .pending)
                    AcmeToolCall(
                        name: "deploy_preview", status: .error, output: "No such project", durationMs: 48)
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("AgentApproval", variant: .label, tone: .secondary)
                    AcmeAgentApproval(
                        title: "Apply database migration",
                        description: "Adds an index on sessions(updated_at).",
                        tone: .medium,
                        status: approvalStatus,
                        details: "CREATE INDEX CONCURRENTLY idx_sessions_updated ON sessions(updated_at);",
                        onApprove: { approvalStatus = .approved },
                        onReject: { approvalStatus = .rejected },
                        onEdit: { approvalStatus = .edited }
                    )
                    AcmeAgentApproval(title: "Delete the old index", tone: .high, status: .rejected)
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("DiffView", variant: .label, tone: .secondary)
                    AcmeDiffView(
                        label: "Token diff",
                        lines: [
                            AcmeDiffLine(type: .context, content: "const mode = theme.mode;", oldLine: 12, newLine: 12),
                            AcmeDiffLine(type: .removed, content: "return resolveColor(mode);", oldLine: 13),
                            AcmeDiffLine(type: .added, content: "return resolveColor(mode, contrast);", newLine: 13),
                        ],
                        filename: "src/tokens.ts",
                        layout: .unified,
                        showLineNumbers: true
                    )
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("Sources", variant: .label, tone: .secondary)
                    AcmeSources(label: "Cited references", items: sources, variant: .list, onSelect: { _ in })
                    AcmeSources(label: "Hold a citation to preview it", items: sources, onSelect: { _ in })
                }

                VStack(alignment: .leading, spacing: theme.space.s2) {
                    AcmeText("PromptInput", variant: .label, tone: .secondary)
                    AcmePromptInput(
                        label: "Message assistant",
                        value: $promptText,
                        placeholder: "Ask a follow-up…",
                        models: [
                            AcmePromptOption(value: "claude-sonnet", label: "Sonnet"),
                            AcmePromptOption(value: "claude-opus", label: "Opus"),
                        ],
                        model: selectedModel,
                        attachments: [
                            AcmePromptAttachment(id: "a1", label: "tokens.json"),
                        ],
                        onSubmit: { _ in },
                        onModelChange: { selectedModel = $0 },
                        onAttach: {},
                        onRemoveAttachment: { _ in }
                    )
                }
            }
        }
    }
}

/// A feed of a thousand messages, which draws those in view, follows its end as more arrive and
/// lets go of it once it is scrolled up.
private struct LongConversationSpecimen: View {
    private struct Entry: Identifiable {
        let id: String
        let role: AcmeMessageRole
        var text: String
    }

    @State private var entries = (1...1000).map { number in
        Entry(
            id: "\(number)",
            role: number.isMultiple(of: 2) ? .assistant : .user,
            text: number.isMultiple(of: 2)
                ? String(repeating: "Checked token pair \(number). ", count: number % 5 + 1)
                : "Check pair \(number)."
        )
    }
    @State private var streams = false
    @Environment(\.acmeTheme) private var theme

    var body: some View {
        VStack(alignment: .leading, spacing: theme.space.s2) {
            AcmeConversation(
                label: "Agent session",
                count: entries.count,
                itemKey: { entries[$0].id }
            ) { index in
                let entry = entries[index]
                AcmeMessage(
                    role: entry.role,
                    content: entry.text,
                    streaming: streams && index == entries.count - 1
                )
            }
            .frame(height: theme.space.s16 * 5)

            HStack(spacing: theme.space.s2) {
                AcmeButton("Stream an answer", variant: .secondary, size: .sm, disabled: streams) {
                    streams = true
                }
                AcmeButton("Load earlier", variant: .ghost, size: .sm) {
                    let first = entries.count
                    entries.insert(
                        contentsOf: (0..<20).map {
                            Entry(id: "earlier-\(first)-\($0)", role: .user, text: "Earlier message \($0).")
                        },
                        at: 0)
                }
            }
        }
        .task(id: streams) {
            guard streams else { return }
            entries.append(Entry(id: "answer-\(entries.count)", role: .assistant, text: "All"))
            for word in String(repeating: "of the pairs meet their contrast ratio. ", count: 6).split(separator: " ") {
                try? await Task.sleep(for: .milliseconds(120))
                guard !Task.isCancelled else { return }
                entries[entries.count - 1].text += " \(word)"
            }
            streams = false
        }
    }
}
