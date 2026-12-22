import '../../../acme_ui.dart';
import '../shared.dart';

class PromptInputSpecimen extends StatefulWidget {
  const PromptInputSpecimen({super.key});

  @override
  State<PromptInputSpecimen> createState() => _PromptInputSpecimenState();
}

class _PromptInputSpecimenState extends State<PromptInputSpecimen> {
  String _value = '';
  String _model = 'sonnet';

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    PromptInput(
      label: 'Ask the agent',
      value: _value,
      placeholder: 'Type a prompt or /command...',
      models: const [
        PromptOption(value: 'sonnet', label: 'Sonnet'),
        PromptOption(value: 'opus', label: 'Opus'),
      ],
      model: _model,
      attachments: const [PromptAttachment(id: 'f1', label: 'components.json')],
      onChanged: (v) => setState(() => _value = v),
      onModelChanged: (m) => setState(() => _model = m),
      onAttach: () {},
      onRemoveAttachment: (_) {},
      onSubmit: (_) => setState(() => _value = ''),
    ),
    PromptInput(
      label: 'Ask while it answers',
      value: 'Compare the two themes\nand list what differs',
      streaming: true,
      onChanged: (_) {},
      onStop: () {},
    ),
  ]);
}
