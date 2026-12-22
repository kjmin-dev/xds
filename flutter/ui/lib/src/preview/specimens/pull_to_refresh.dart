import '../../../acme_ui.dart';
import '../shared.dart';

class PullToRefreshSpecimen extends StatefulWidget {
  const PullToRefreshSpecimen({super.key});

  @override
  State<PullToRefreshSpecimen> createState() => _PullToRefreshSpecimenState();
}

class _PullToRefreshSpecimenState extends State<PullToRefreshSpecimen> {
  bool _refreshing = false;
  int _times = 0;

  Future<void> _refresh() async {
    setState(() => _refreshing = true);
    await Future<void>.delayed(const Duration(seconds: 2));
    if (!mounted) return;
    setState(() {
      _refreshing = false;
      _times++;
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    Widget row(String text) =>
        Padding(padding: EdgeInsets.all(theme.space.s3), child: Text(text));
    return specimenColumn(context, [
      SizedBox(
        height: theme.space.s16 * 3,
        child: PullToRefresh(
          refreshing: _refreshing,
          onRefresh: _refresh,
          child: ListView(
            children: [
              row('Pull the list down. Refreshed $_times times.'),
              for (var i = 1; i <= 10; i++) row('Message $i'),
            ],
          ),
        ),
      ),
      PullToRefresh(
        refreshing: true,
        onRefresh: () {},
        child: SizedBox(height: theme.space.s16, child: row('Refreshing')),
      ),
    ]);
  }
}
