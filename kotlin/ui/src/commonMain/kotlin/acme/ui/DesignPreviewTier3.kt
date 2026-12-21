package acme.ui

import acme.tokens.Space
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue

@Composable
internal fun Tier3ComponentsSection() {
    var approvalStatus by remember { mutableStateOf(AgentApprovalStatus.Pending) }
    var promptText by remember { mutableStateOf("") }
    var selectedModel by remember { mutableStateOf("sonnet") }
    var feedback by remember { mutableStateOf<MessageFeedback?>(null) }
    var branchIndex by remember { mutableStateOf(0) }

    Section("AI & Agentic UI") {
        Column(verticalArrangement = Arrangement.spacedBy(Space.s4)) {
            Conversation(
                label = "Agent conversation",
                atBottom = false,
                onJumpToLatest = {},
            ) {
                Message(
                    role = MessageRole.User,
                    author = "You",
                    timestamp = "10:14",
                    content = "Summarize the token changes in this branch.",
                )
                Message(
                    role = MessageRole.Assistant,
                    author = "Assistant",
                    timestamp = "10:14",
                    content = "Added approval, diff, and message color tokens across light and dark modes.",
                    branchIndex = branchIndex,
                    branchCount = 2,
                    feedback = feedback,
                    onBranchChange = { branchIndex = it },
                    onCopy = {},
                    onRegenerate = {},
                    onFeedback = { feedback = it },
                )
            }

            Reasoning(
                summary = "Checked token schemas and contrast pairs",
                durationMs = 1420L,
                defaultOpen = true,
                steps = listOf(
                    ReasoningStep(id = "s1", label = "Inspect color.light.json", status = ReasoningStepStatus.Done),
                    ReasoningStep(id = "s2", label = "Verify WCAG AA contrast", detail = "All pairs pass", status = ReasoningStepStatus.Done),
                ),
            )

            ToolCall(
                name = "read_file",
                status = ToolCallStatus.Success,
                durationMs = 84L,
                input = """{"path": "design/components.json"}""",
                output = """{"components": 87}""",
                defaultOpen = true,
            )

            DiffView(
                label = "Token diff",
                filename = "design/tokens/color.light.json",
                layout = DiffViewLayout.Unified,
                showLineNumbers = true,
                lines = listOf(
                    DiffLine(DiffLineType.Context, "  \"approval\": {", oldLine = 12, newLine = 12),
                    DiffLine(DiffLineType.Removed, "    \"low\": { \"\$value\": \"#1d4ed8\" }", oldLine = 13),
                    DiffLine(DiffLineType.Added, "    \"low\": { \"\$value\": \"#175cd3\" }", newLine = 13),
                    DiffLine(DiffLineType.Context, "  }", oldLine = 14, newLine = 14),
                ),
            )

            AgentApproval(
                title = "Run database migration",
                description = "Applies 2 pending schema migrations to staging.",
                tone = AgentApprovalTone.High,
                status = approvalStatus,
                details = "prisma migrate deploy --schema=prisma/schema.prisma",
                onApprove = { approvalStatus = AgentApprovalStatus.Approved },
                onEdit = { approvalStatus = AgentApprovalStatus.Edited },
                onReject = { approvalStatus = AgentApprovalStatus.Rejected },
            )

            Sources(
                label = "Cited sources",
                variant = SourcesVariant.Inline,
                items = listOf(
                    SourceItem(id = "1", title = "Design Tokens Spec", domain = "designtokens.org", url = "https://designtokens.org"),
                    SourceItem(id = "2", title = "WCAG 2.2 Contrast", domain = "w3.org", url = "https://w3.org/WAI"),
                ),
                onSelect = {},
            )

            PromptInput(
                label = "Ask the agent",
                value = promptText,
                placeholder = "Type a prompt or /command...",
                models = listOf(
                    PromptOption("sonnet", "Sonnet"),
                    PromptOption("opus", "Opus"),
                ),
                model = selectedModel,
                attachments = listOf(PromptAttachment("f1", "components.json")),
                onValueChange = { promptText = it },
                onModelChange = { selectedModel = it },
                onAttach = {},
                onRemoveAttachment = {},
                onSubmit = { promptText = "" },
            )
        }
    }
}
