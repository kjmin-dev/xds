import '../../../acme_ui.dart';

class EmptyStateSpecimen extends StatelessWidget {
  const EmptyStateSpecimen({super.key});

  @override
  Widget build(BuildContext context) => EmptyState(
    icon: IconName.search,
    title: 'No results',
    description: 'Try a different search.',
    action: Button(label: 'Clear search', onPressed: () {}),
  );
}
