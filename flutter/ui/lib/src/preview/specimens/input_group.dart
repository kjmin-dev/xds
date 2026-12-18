import '../../../acme_ui.dart';
import '../shared.dart';

class InputGroupSpecimen extends StatelessWidget {
  const InputGroupSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    InputGroup(
      startAddon: 'https://',
      endAddon: '.acme.dev',
      child: Padding(
        padding: EdgeInsets.symmetric(
          horizontal: AcmeTheme.of(context).space.s3,
        ),
        child: const Text('studio', variant: TextVariant.body),
      ),
    ),
    InputGroup(
      startAddon: r'$',
      endAddon: 'USD',
      invalid: true,
      child: Padding(
        padding: EdgeInsets.symmetric(
          horizontal: AcmeTheme.of(context).space.s3,
        ),
        child: const Text('0.00', variant: TextVariant.body),
      ),
    ),
    InputGroup(
      startAddon: '@',
      disabled: true,
      child: Padding(
        padding: EdgeInsets.symmetric(
          horizontal: AcmeTheme.of(context).space.s3,
        ),
        child: const Text(
          'acme',
          variant: TextVariant.body,
          tone: TextTone.secondary,
        ),
      ),
    ),
  ]);
}
