import '../../../acme_ui.dart';
import '../shared.dart';

class CountBadgeSpecimen extends StatelessWidget {
  const CountBadgeSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenWrap(context, [
    CountBadge(count: 3),
    CountBadge(count: 128, max: 99, label: 'Unread notifications'),
    CountBadge(count: 2, child: Icon(IconName.bell)),
  ]);
}
