import Foundation

/// How long a step of an agent took, as ToolCall and Reasoning write it.
func formatDurationMs(_ ms: Double) -> String {
    ms >= 1000 ? String(format: "%.1fs", ms / 1000) : "\(Int(ms.rounded()))ms"
}
