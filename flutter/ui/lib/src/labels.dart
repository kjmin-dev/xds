// The names the components give their own parts, in the app's language: a sheet's close action,
// a top bar's back button, a banner's dismiss button. The web libraries', React Native's,
// Compose's and GPUI's `Labels` take the same keys, with the same English defaults.

import 'package:flutter/widgets.dart';

/// The labels the components inside [Labels] give their own parts, by key. A label left null
/// keeps the one of the [Labels] around this one, or else the English one.
@immutable
final class ComponentLabels {
  const ComponentLabels({
    this.close,
    this.back,
    this.dismiss,
    this.clear,
    this.previousMonth,
    this.nextMonth,
    this.start,
    this.end,
    this.done,
    this.breadcrumb,
    this.pagination,
    this.previousPage,
    this.nextPage,
    this.noMatches,
    this.sortedAscending,
    this.sortedDescending,
  });

  final String? close,
      back,
      dismiss,
      clear,
      previousMonth,
      nextMonth,
      start,
      end,
      done,
      breadcrumb,
      pagination,
      previousPage,
      nextPage,
      noMatches,
      sortedAscending,
      sortedDescending;
}

/// The labels in effect, every one of them given: what [Labels.of] returns. `labels` in
/// design/components.json lists the same keys and the English ones, which
/// `test/theme_test.dart` holds [english] to.
@immutable
final class BuiltInLabels {
  const BuiltInLabels({
    required this.close,
    required this.back,
    required this.dismiss,
    required this.clear,
    required this.previousMonth,
    required this.nextMonth,
    required this.start,
    required this.end,
    required this.done,
    required this.breadcrumb,
    required this.pagination,
    required this.previousPage,
    required this.nextPage,
    required this.noMatches,
    required this.sortedAscending,
    required this.sortedDescending,
  });

  static const english = BuiltInLabels(
    close: 'Close',
    back: 'Back',
    dismiss: 'Dismiss',
    clear: 'Clear',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    start: 'Start',
    end: 'End',
    done: 'Done',
    breadcrumb: 'Breadcrumb',
    pagination: 'Pagination',
    previousPage: 'Previous page',
    nextPage: 'Next page',
    noMatches: 'No matches',
    sortedAscending: 'Sorted ascending',
    sortedDescending: 'Sorted descending',
  );

  final String close,
      back,
      dismiss,
      clear,
      previousMonth,
      nextMonth,
      start,
      end,
      done,
      breadcrumb,
      pagination,
      previousPage,
      nextPage,
      noMatches,
      sortedAscending,
      sortedDescending;

  /// The labels by key, as the contract lists them.
  Map<String, String> toMap() => {
    'close': close,
    'back': back,
    'dismiss': dismiss,
    'clear': clear,
    'previousMonth': previousMonth,
    'nextMonth': nextMonth,
    'start': start,
    'end': end,
    'done': done,
    'breadcrumb': breadcrumb,
    'pagination': pagination,
    'previousPage': previousPage,
    'nextPage': nextPage,
    'noMatches': noMatches,
    'sortedAscending': sortedAscending,
    'sortedDescending': sortedDescending,
  };

  /// These labels with every one [inner] gives in place of this one's.
  BuiltInLabels merge(ComponentLabels inner) => BuiltInLabels(
    close: inner.close ?? close,
    back: inner.back ?? back,
    dismiss: inner.dismiss ?? dismiss,
    clear: inner.clear ?? clear,
    previousMonth: inner.previousMonth ?? previousMonth,
    nextMonth: inner.nextMonth ?? nextMonth,
    start: inner.start ?? start,
    end: inner.end ?? end,
    done: inner.done ?? done,
    breadcrumb: inner.breadcrumb ?? breadcrumb,
    pagination: inner.pagination ?? pagination,
    previousPage: inner.previousPage ?? previousPage,
    nextPage: inner.nextPage ?? nextPage,
    noMatches: inner.noMatches ?? noMatches,
    sortedAscending: inner.sortedAscending ?? sortedAscending,
    sortedDescending: inner.sortedDescending ?? sortedDescending,
  );
}

/// Gives the components inside it the names of their own parts:
/// `Labels(value: ComponentLabels(close: '닫기', back: '뒤로'), child: ...)`. A label passed to a
/// component wins. One inside another replaces only the labels it names. A sheet or a dialog
/// takes the labels of the place it opened from.
class Labels extends StatelessWidget {
  const Labels({super.key, required this.value, required this.child});

  final ComponentLabels value;
  final Widget child;

  /// The labels in effect where [context] is.
  static BuiltInLabels of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_LabelsScope>()?.value ??
      BuiltInLabels.english;

  @override
  Widget build(BuildContext context) =>
      _LabelsScope(value: of(context).merge(value), child: child);
}

/// Hands labels already merged to a route drawn outside the widgets they were given in. The
/// package does not export it.
class LabelsScope extends StatelessWidget {
  const LabelsScope({super.key, required this.value, required this.child});

  final BuiltInLabels value;
  final Widget child;

  @override
  Widget build(BuildContext context) =>
      _LabelsScope(value: value, child: child);
}

class _LabelsScope extends InheritedWidget {
  const _LabelsScope({required this.value, required super.child});

  final BuiltInLabels value;

  @override
  bool updateShouldNotify(_LabelsScope old) {
    final now = value.toMap(), before = old.value.toMap();
    return now.keys.any((key) => now[key] != before[key]);
  }
}
