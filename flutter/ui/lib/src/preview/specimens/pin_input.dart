import '../../../acme_ui.dart';
import '../shared.dart';

class PinInputSpecimen extends StatefulWidget {
  const PinInputSpecimen({super.key});
  @override
  State<PinInputSpecimen> createState() => _PinInputSpecimenState();
}

class _PinInputSpecimenState extends State<PinInputSpecimen> {
  String value = '';
  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    PinInput(
      label: 'Verification code',
      value: value,
      onChanged: (next) => setState(() => value = next),
      description: 'Enter the six-digit code.',
    ),
    PinInput(
      label: 'Private code',
      value: '0123',
      onChanged: (_) {},
      length: 4,
      mask: true,
      otp: false,
    ),
    PinInput(
      label: 'Recovery code',
      value: 'A0B1',
      onChanged: (_) {},
      length: 4,
      type: PinInputType.alphanumeric,
      error: 'This code has expired.',
    ),
    PinInput(
      label: 'Locked code',
      value: '123456',
      onChanged: (_) {},
      disabled: true,
    ),
  ]);
}
