import '../../../acme_ui.dart';
import '../shared.dart';

class ToolCallSpecimen extends StatelessWidget {
  const ToolCallSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, const [
    ToolCall(
      name: 'read_file',
      status: ToolCallStatus.success,
      durationMs: 84,
      input: '{"path": "design/components.json"}',
      output: '{"components": 87}',
      defaultOpen: true,
    ),
    ToolCall(name: 'write_file', status: ToolCallStatus.pending),
    ToolCall(name: 'run_tests', status: ToolCallStatus.running),
    ToolCall(
      name: 'deploy_preview',
      status: ToolCallStatus.error,
      durationMs: 2350,
      output: 'The host did not answer.',
    ),
  ]);
}
