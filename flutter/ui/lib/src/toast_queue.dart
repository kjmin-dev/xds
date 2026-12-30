import 'dart:async';

import 'package:flutter/widgets.dart';

import 'modals.dart';
import 'theme.dart';

/// A toast in a [ToastQueue]: what a [Toast] shows, with the [id] the queue reports it by.
@immutable
class QueuedToast {
  const QueuedToast({
    required this.id,
    required this.message,
    this.action,
    this.duration,
    this.tone = ToastTone.neutral,
  });

  /// Names the toast to the app, in the queue's `onClose`.
  final Object id;
  final String message;
  final ToastAction? action;

  /// How long it stays once it shows. Without one, it is the theme's `motion.duration-toast`;
  /// [Duration.zero] keeps it until the app takes it out.
  final Duration? duration;

  /// What it reports, as [Toast.tone].
  final ToastTone tone;
}

/// How many toasts wait behind the one shown. A toast says what just happened, and one that has
/// waited behind three others, for several seconds each, no longer does: [queueToast] lets the
/// oldest that waits make way for a new one.
const toastQueueWaiting = 3;

/// [toasts] with [toast] added at the end. The one shown, the first, stays; one that says what
/// the last to wait says takes that one's place, so a save repeated five times leaves one "Saved"
/// waiting, not five; and no more than [toastQueueWaiting] wait, the oldest making way. The same
/// as the web's.
List<QueuedToast> queueToast(List<QueuedToast> toasts, QueuedToast toast) {
  if (toasts.isEmpty) return [toast];
  final [shown, ...waiting] = toasts;
  final next = waiting.isNotEmpty && waiting.last.message == toast.message
      ? [...waiting.take(waiting.length - 1), toast]
      : [...waiting, toast];
  final kept = next.length > toastQueueWaiting
      ? next.sublist(next.length - toastQueueWaiting)
      : next;
  return [shown, ...kept];
}

/// What a queue does next: keep the toast on screen, close it, wait to show the next, or
/// nothing.
enum ToastQueueStep { keep, close, wait, idle }

/// What a queue does next, given its toasts and the id of the one on screen. A queue shows the
/// first toast; when the app takes that one out it closes, and the next comes
/// `motion.duration-normal` later, not at once: the time a toast takes to slide away, so the two
/// are never on screen together or read as one, a screen reader reads the next out as a message
/// of its own, and the next one's time starts afresh.
@visibleForTesting
ToastQueueStep toastQueueStep(List<QueuedToast> toasts, Object? visible) {
  final first = toasts.firstOrNull;
  if (visible != null) {
    return first?.id == visible ? ToastQueueStep.keep : ToastQueueStep.close;
  }
  return first == null ? ToastQueueStep.idle : ToastQueueStep.wait;
}

/// Shows the app's toasts one at a time, in their order: the first of [toasts], which stays for
/// its own duration or until its action is chosen, and then the next, `motion.duration-normal`
/// after the one before has gone. Add a toast with [queueToast], which keeps at most three
/// waiting, and take one out in [onClose]. Put it where a single [Toast] would go.
class ToastQueue extends StatefulWidget {
  const ToastQueue({super.key, required this.toasts, required this.onClose});

  /// The toasts to show, oldest first. The queue shows the first, and the rest wait their turn.
  final List<QueuedToast> toasts;

  /// Called with a toast's id when its time is up or its action was chosen. Take it out of
  /// [toasts] in it.
  final ValueChanged<Object> onClose;

  @override
  State<ToastQueue> createState() => _ToastQueueState();
}

class _ToastQueueState extends State<ToastQueue> {
  Object? _visible;
  // The toast drawn, kept while it slides away after it has left the queue, so that it does not
  // go blank on its way out.
  QueuedToast? _drawn;
  Timer? _gap;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _follow();
  }

  @override
  void didUpdateWidget(ToastQueue old) {
    super.didUpdateWidget(old);
    _follow();
  }

  /// Moves the queue on from what the app gives: closes the toast it took out, or waits to show
  /// the next.
  void _follow() {
    if (toastQueueStep(widget.toasts, _visible) == ToastQueueStep.close) {
      _visible = null;
    }
    if (toastQueueStep(widget.toasts, _visible) != ToastQueueStep.wait ||
        _gap != null) {
      return;
    }
    // The toast that waits may change before its turn: the first when the time is up shows.
    _gap = Timer(AcmeTheme.of(context).motion.durationNormal, () {
      if (!mounted) return;
      setState(() {
        _gap = null;
        final next = widget.toasts.firstOrNull;
        if (next == null) return;
        _drawn = next;
        _visible = next.id;
      });
    });
  }

  @override
  void dispose() {
    _gap?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final open = toastQueueStep(widget.toasts, _visible) == ToastQueueStep.keep;
    // While it is shown, the app's latest copy of it, should the app change its message.
    final toast = open ? widget.toasts.first : _drawn;
    return Toast(
      open: open,
      message: toast?.message ?? '',
      action: toast?.action,
      duration: toast?.duration,
      tone: toast?.tone ?? ToastTone.neutral,
      onClose: () {
        if (open) widget.onClose(widget.toasts.first.id);
      },
    );
  }
}
