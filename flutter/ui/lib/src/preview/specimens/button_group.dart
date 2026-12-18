import '../../../acme_ui.dart';
import '../shared.dart';

class ButtonGroupSpecimen extends StatelessWidget {
  const ButtonGroupSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    ButtonGroup(
      label: 'Actions',
      child: [
        Button(
          label: 'Cancel',
          variant: ButtonVariant.secondary,
          onPressed: () {},
        ),
        Button(label: 'Save', variant: ButtonVariant.primary, onPressed: () {}),
      ],
    ),
    ButtonGroup(
      label: 'View mode',
      attached: true,
      child: [
        Button(
          label: 'Day',
          variant: ButtonVariant.secondary,
          onPressed: () {},
        ),
        Button(
          label: 'Week',
          variant: ButtonVariant.secondary,
          onPressed: () {},
        ),
        Button(
          label: 'Month',
          variant: ButtonVariant.secondary,
          onPressed: () {},
        ),
      ],
    ),
    ButtonGroup(
      label: 'Stacked actions',
      orientation: ButtonGroupOrientation.vertical,
      child: [
        Button(
          label: 'Export CSV',
          variant: ButtonVariant.secondary,
          onPressed: () {},
        ),
        Button(
          label: 'Export JSON',
          variant: ButtonVariant.secondary,
          onPressed: () {},
        ),
      ],
    ),
  ]);
}
