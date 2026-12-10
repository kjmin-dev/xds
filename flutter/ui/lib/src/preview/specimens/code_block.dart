import '../../../acme_ui.dart';
import '../shared.dart';

class CodeBlockSpecimen extends StatelessWidget {
  const CodeBlockSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, const [
    CodeBlock(
      title: 'Install',
      language: 'sh',
      code: 'xds doctor\nmise run //flutter:check',
      showLineNumbers: true,
    ),
  ]);
}
