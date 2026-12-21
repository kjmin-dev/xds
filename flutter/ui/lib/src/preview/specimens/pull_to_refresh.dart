import '../../../acme_ui.dart';
import '../shared.dart';

class PullToRefreshSpecimen extends StatefulWidget {
  const PullToRefreshSpecimen({super.key});

  @override
  State<PullToRefreshSpecimen> createState() => _PullToRefreshSpecimenState();
}

class _PullToRefreshSpecimenState extends State<PullToRefreshSpecimen> {
  bool _refreshing = false;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    PullToRefresh(
      refreshing: _refreshing,
      onRefresh: () => setState(() => _refreshing = !_refreshing),
      child: const Text(
        'Pull down to refresh feed',
        variant: TextVariant.body,
        tone: TextTone.secondary,
      ),
    ),
  ]);
}
