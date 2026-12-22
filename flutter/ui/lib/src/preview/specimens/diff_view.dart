import '../../../acme_ui.dart';
import '../shared.dart';

class DiffViewSpecimen extends StatelessWidget {
  const DiffViewSpecimen({super.key});

  static const _lines = [
    DiffLine(
      type: DiffLineType.context,
      content: '  "approval": {',
      oldLine: 12,
      newLine: 12,
    ),
    DiffLine(
      type: DiffLineType.removed,
      content: '    "low": { "\$value": "#1d4ed8" }',
      oldLine: 13,
    ),
    DiffLine(
      type: DiffLineType.added,
      content: '    "low": { "\$value": "#175cd3" }',
      newLine: 13,
    ),
    DiffLine(
      type: DiffLineType.context,
      content: '  }',
      oldLine: 14,
      newLine: 14,
    ),
  ];

  @override
  Widget build(BuildContext context) => specimenColumn(context, const [
    DiffView(
      label: 'Token diff',
      filename: 'design/tokens/color.light.json',
      layout: DiffViewLayout.unified,
      lines: _lines,
    ),
    DiffView(
      label: 'Token diff side by side',
      layout: DiffViewLayout.split,
      showLineNumbers: false,
      lines: _lines,
    ),
  ]);
}
