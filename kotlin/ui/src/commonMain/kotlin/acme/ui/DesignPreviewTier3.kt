package acme.ui

import acme.tokens.Space
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier

private const val Findings = """## What I found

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
| Badge | 36 |"""

@Composable
internal fun Tier3ComponentsSection() {
    var approvalStatus by remember { mutableStateOf(AgentApprovalStatus.Pending) }
    var promptText by remember { mutableStateOf("") }
    var selectedModel by remember { mutableStateOf("sonnet") }
    var feedback by remember { mutableStateOf<MessageFeedback?>(null) }
    // Starts let go, so that the control that leads back is in the picture.
    var following by remember { mutableStateOf(false) }
    var thinking by remember { mutableStateOf(false) }
    var branchIndex by remember { mutableStateOf(0) }

    Section("AI & Agentic UI") {
        Column(verticalArrangement = Arrangement.spacedBy(Space.s4)) {
            Conversation(
                label = "Agent conversation",
                // The page is drawn at its full height, where a feed has none of its own.
                modifier = Modifier.height(Space.s16 * 6),
            ) {
                Message(
                    role = MessageRole.User,
                    timestamp = "10:14",
                    content = "Summarize the token changes in this branch.",
                )
                Message(
                    role = MessageRole.Assistant,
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
                Message(role = MessageRole.Assistant, content = "Checking the contrast of each pair", streaming = true)
            }

            Message(
                role = MessageRole.Assistant,
                timestamp = "10:15",
                content = Findings,
                markdown = true,
            )

            Conversation(
                label = "Long conversation",
                modifier = Modifier.height(Space.s16 * 4),
                atBottom = following,
                onAtBottomChange = { following = it },
                onJumpToLatest = { following = true },
                count = 2000,
                itemKey = { "message-$it" },
                renderItem = { index ->
                    Message(
                        role = if (index % 2 == 0) MessageRole.User else MessageRole.Assistant,
                        content = "Message ${index + 1}",
                    )
                },
            )

            Conversation(label = "Empty conversation", empty = "No messages yet")

            Reasoning(
                summary = "Checked token schemas and contrast pairs",
                durationMs = 1420L,
                defaultOpen = true,
                steps = listOf(
                    ReasoningStep(id = "s1", label = "Inspect color.light.json", status = ReasoningStepStatus.Done),
                    ReasoningStep(id = "s2", label = "Verify WCAG AA contrast", detail = "All pairs pass", status = ReasoningStepStatus.Done),
                ),
            )

            // Counts from a press and not at once: a page drawn into an image has no clock of its own.
            Button(
                label = if (thinking) "Stop thinking" else "Start thinking",
                onClick = { thinking = !thinking },
                size = ControlSize.Sm,
            )
            Reasoning(
                streaming = thinking,
                steps = listOf(
                    ReasoningStep(id = "r1", label = "Read the contract", status = ReasoningStepStatus.Done),
                    ReasoningStep(id = "r2", label = "Compare the clients", status = ReasoningStepStatus.Running),
                    ReasoningStep(id = "r3", label = "Write the answer", status = ReasoningStepStatus.Pending),
                ),
                defaultOpen = true,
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

            DiffView(
                label = "Token diff, side by side",
                layout = DiffViewLayout.Split,
                lines = listOf(
                    DiffLine(DiffLineType.Context, "tokens {", oldLine = 998, newLine = 998),
                    DiffLine(DiffLineType.Removed, "low: blue-700", oldLine = 999),
                    DiffLine(DiffLineType.Added, "low: blue-600", newLine = 999),
                    DiffLine(DiffLineType.Added, "high: red-600", newLine = 1000),
                    DiffLine(DiffLineType.Context, "}", oldLine = 1000, newLine = 1001),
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
                    SourceItem(id = "1", title = "Design Tokens Spec", domain = "designtokens.org", snippet = "A shared format for the values of a design system.", url = "https://designtokens.org"),
                    SourceItem(id = "2", title = "WCAG 2.2 Contrast", domain = "w3.org", snippet = "Text has a contrast ratio of at least 4.5 to 1.", url = "https://w3.org/WAI"),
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
