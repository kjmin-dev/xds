/// How long a step of an agent took, as a Reasoning and a ToolCall show it. Not exported.
String formatElapsed(int durationMs) {
  if (durationMs >= 1000) {
    final tenths = (durationMs + 50) ~/ 100;
    return '${tenths ~/ 10}.${tenths % 10}s';
  }
  return '${durationMs}ms';
}
