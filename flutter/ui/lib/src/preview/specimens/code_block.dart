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
    CodeBlock(
      title: 'total.ts',
      language: 'ts',
      code: '// What the cart comes to.\nfunction total(prices: number[]) {\n  if (prices.length === 0) return "0.00";\n  return sum(prices).toFixed(2);\n}',
    ),
  ]);
}
