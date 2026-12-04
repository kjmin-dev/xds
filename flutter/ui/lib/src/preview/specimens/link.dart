import 'package:flutter/widgets.dart' as w show Text;

import '../../../acme_ui.dart';
import '../shared.dart';

class LinkSpecimen extends StatelessWidget {
  const LinkSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    specimenWrap(context, [
      Link(label: 'Terms of service', onPressed: () {}),
      // The app opens https://example.com here: a Flutter link has no address.
      Link(label: 'example.com', external: true, onPressed: () {}),
      Link(label: 'Unavailable', disabled: true, onPressed: () {}),
    ]),
    w.Text.rich(
      TextSpan(
        children: [
          const TextSpan(text: 'Read the '),
          Link(label: 'privacy policy', onPressed: () {}).span,
          const TextSpan(text: ' before you create an account.'),
        ],
      ),
    ),
  ]);
}
