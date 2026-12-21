import '../../../acme_ui.dart';
import '../shared.dart';

class ConversationSpecimen extends StatelessWidget {
  const ConversationSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Conversation(
      label: 'Agent conversation',
      atBottom: false,
      onJumpToLatest: () {},
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: AcmeTheme.of(context).space.s2,
        children: const [
          Message(
            role: MessageRole.user,
            author: 'You',
            timestamp: '10:14',
            content: 'Summarize the token changes in this branch.',
          ),
          Message(
            role: MessageRole.assistant,
            author: 'Assistant',
            timestamp: '10:14',
            content: 'Added approval, diff, and message color tokens across light and dark modes.',
          ),
        ],
      ),
    ),
  ]);
}
