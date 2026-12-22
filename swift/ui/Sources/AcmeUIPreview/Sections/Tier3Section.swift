import AcmeUI
import SwiftUI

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
                    AcmeConversation(
                        label: "Agent session",
                        atBottom: false,
                        onJumpToLatest: {}
                    ) {
                        AcmeMessage(
                            role: .user,
                            content: "Update the token build to validate contrast pairs.",
                            author: "You",
                            timestamp: "10:14 AM"
                        )
                        AcmeMessage(
                            role: .assistant,
                            content: "Added contrast pairs for approval, diff, and message tokens.",
                            author: "Assistant",
                            timestamp: "10:14 AM",
                            branchIndex: branchIndex,
                            branchCount: 2,
                            feedback: messageFeedback,
                            onBranchChange: { branchIndex = $0 },
                            onCopy: {},
                            onRegenerate: {},
                            onFeedback: { messageFeedback = $0 }
                        )
                    }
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
                    AcmeSources(
                        label: "Cited references",
                        items: [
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
                        ],
                        variant: .list,
                        onSelect: { _ in }
                    )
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
