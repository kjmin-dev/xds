import '../../../acme_ui.dart';
import '../shared.dart';

class BreadcrumbSpecimen extends StatelessWidget {
  const BreadcrumbSpecimen({super.key});

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Breadcrumb(
      items: [
        BreadcrumbItem(label: 'Home', onPressed: () {}),
        BreadcrumbItem(label: 'Projects', onPressed: () {}),
        const BreadcrumbItem.current(label: 'Website redesign'),
      ],
    ),
    // Narrower than the trail, so it wraps between places. The column stretches its
    // children, so the narrow box is aligned within it.
    Align(
      alignment: AlignmentDirectional.centerStart,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 224),
        child: Breadcrumb(
          items: [
            BreadcrumbItem(label: 'Home', onPressed: () {}),
            BreadcrumbItem(label: 'Settings', onPressed: () {}),
            BreadcrumbItem(label: 'Notifications', onPressed: () {}),
            const BreadcrumbItem.current(label: 'Email and messages'),
          ],
        ),
      ),
    ),
  ]);
}
