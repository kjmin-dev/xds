import '../../../acme_ui.dart';
import '../shared.dart';

const _findings = '''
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
| Badge | 36 |''';

class MessageSpecimen extends StatefulWidget {
  const MessageSpecimen({super.key});

  @override
  State<MessageSpecimen> createState() => _MessageSpecimenState();
}

class _MessageSpecimenState extends State<MessageSpecimen> {
  int _branch = 0;
  MessageFeedback? _feedback;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    const Message(
      role: MessageRole.user,
      author: 'You',
      timestamp: '10:14',
      content: 'How does the theme contrast check work?',
    ),
    Message(
      role: MessageRole.assistant,
      author: 'Reviewer',
      timestamp: '10:14',
      content: 'Every foreground and background pair is verified against WCAG AA in both light and dark modes.',
      branchIndex: _branch,
      branchCount: 2,
      feedback: _feedback,
      onBranchChanged: (i) => setState(() => _branch = i),
      onCopy: () {},
      onRegenerate: () {},
      onFeedback: (f) => setState(() => _feedback = f),
    ),
    Message(
      role: MessageRole.assistant,
      author: 'Reviewer',
      timestamp: '10:15',
      content: _findings,
      markdown: true,
      onLinkPress: (_) {},
    ),
    const Message(
      role: MessageRole.assistant,
      content: 'Checking the pairs of the new group',
      streaming: true,
    ),
    const Message(role: MessageRole.system, content: 'The model was changed.'),
  ]);
}
