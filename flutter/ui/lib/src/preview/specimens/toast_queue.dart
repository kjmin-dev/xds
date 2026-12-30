import '../../../acme_ui.dart';
import '../shared.dart';

class ToastQueueSpecimen extends StatefulWidget {
  const ToastQueueSpecimen({super.key});

  @override
  State<ToastQueueSpecimen> createState() => _ToastQueueSpecimenState();
}

class _ToastQueueSpecimenState extends State<ToastQueueSpecimen> {
  List<QueuedToast> queued = const [];
  int archived = 0;

  @override
  Widget build(BuildContext context) => specimenColumn(context, [
    Button(
      label: 'Archive three reports',
      variant: ButtonVariant.secondary,
      onPressed: () => setState(() {
        for (final report in const ['weekly', 'monthly', 'yearly']) {
          queued = queueToast(
            queued,
            QueuedToast(
              id: archived++,
              message: 'The $report report is archived.',
              tone: ToastTone.success,
            ),
          );
        }
      }),
    ),
    Text(
      queued.isEmpty
          ? 'Nothing to show.'
          : '${queued.length} to show, one at a time.',
      variant: TextVariant.detail,
      tone: TextTone.secondary,
    ),
    ToastQueue(
      toasts: queued,
      onClose: (id) => setState(
        () => queued = [
          for (final toast in queued)
            if (toast.id != id) toast,
        ],
      ),
    ),
  ]);
}
