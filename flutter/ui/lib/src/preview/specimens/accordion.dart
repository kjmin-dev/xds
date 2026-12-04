import '../../../acme_ui.dart';
import '../shared.dart';

class AccordionSpecimen extends StatefulWidget {
  const AccordionSpecimen({super.key});

  @override
  State<AccordionSpecimen> createState() => _AccordionSpecimenState();
}

class _AccordionSpecimenState extends State<AccordionSpecimen> {
  Set<String> expanded = {'tokens'};

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    for (final multiple in [false, true])
      Accordion(
        items: [
          AccordionItem(
            'tokens',
            'Where do the colors come from?',
            content: Text('The design tokens.'),
          ),
          AccordionItem(
            'themes',
            'How do themes work?',
            content: Text('Every theme supplies an accent and a neutral ramp.'),
          ),
        ],
        expanded: expanded,
        onChanged: (items) => setState(() => expanded = items),
        multiple: multiple,
      ),
  ]);
}
