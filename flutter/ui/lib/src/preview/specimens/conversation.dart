import '../../../acme_ui.dart';
import '../shared.dart';

class ConversationSpecimen extends StatefulWidget {
  const ConversationSpecimen({super.key});

  @override
  State<ConversationSpecimen> createState() => _ConversationSpecimenState();
}

class _ConversationSpecimenState extends State<ConversationSpecimen> {
  /// How many messages were loaded before the first one, and how many the feed has with them.
  int _earlier = 0, _count = 1000;

  static const _said = [
    'Summarize the token changes in this branch.',
    'Added approval, diff and message color tokens across light and dark modes.',
    'Does every pair still pass?',
    'Yes. Each text and background pair is checked against WCAG AA in both modes, at the '
        'standard contrast and at more contrast, before a token is written.',
  ];

  Widget _message(int index) {
    // The number a message keeps when others come before it.
    final number = index - _earlier;
    return Message(
      role: number.isEven ? MessageRole.user : MessageRole.assistant,
      timestamp: '#$number',
      content: _said[number % _said.length],
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    return specimenColumn(context, [
      SizedBox(
        height: theme.space.s16 * 6,
        child: Conversation(
          label: 'Long conversation',
          count: _count,
          itemKey: (index) => '${index - _earlier}',
          renderItem: _message,
        ),
      ),
      specimenWrap(context, [
        Button(
          label: 'New message',
          size: ControlSize.sm,
          onPressed: () => setState(() => _count++),
        ),
        Button(
          label: 'Load earlier',
          size: ControlSize.sm,
          onPressed: () => setState(() {
            _earlier += 10;
            _count += 10;
          }),
        ),
      ]),
      Conversation(
        label: 'Agent conversation',
        streaming: true,
        atBottom: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: theme.space.s3,
          children: [for (var i = 0; i < 2; i++) _message(_earlier + i)],
        ),
      ),
      const Conversation(
        label: 'New conversation',
        empty: 'Ask the agent something to begin.',
      ),
    ]);
  }
}
