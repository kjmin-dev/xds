// The names the components give their own parts, in the app's language: a sheet's close action,
// a top bar's back button, a banner's dismiss button. The web libraries', React Native's,
// Compose's and GPUI's `Labels` take the same keys, with the same English defaults.

import 'package:flutter/widgets.dart';

/// The labels the components inside [Labels] give their own parts, by key. A label left null
/// keeps the one of the [Labels] around this one, or else the English one.
@immutable
final class ComponentLabels {
  const ComponentLabels({
    // keep-sorted start
    this.back,
    this.breadcrumb,
    this.clear,
    this.close,
    this.dismiss,
    this.done,
    this.end,
    this.nextMonth,
    this.nextPage,
    this.noMatches,
    this.pagination,
    this.previousMonth,
    this.previousPage,
    this.sortedAscending,
    this.sortedDescending,
    this.start,
    // keep-sorted end
  });

  // keep-sorted start
  final String? back;
  final String? breadcrumb;
  final String? clear;
  final String? close;
  final String? dismiss;
  final String? done;
  final String? end;
  final String? nextMonth;
  final String? nextPage;
  final String? noMatches;
  final String? pagination;
  final String? previousMonth;
  final String? previousPage;
  final String? sortedAscending;
  final String? sortedDescending;
  final String? start;
  // keep-sorted end
}

/// The labels in effect, every one of them given: what [Labels.of] returns. `labels` in
/// design/components.json lists the same keys and the English ones, which
/// `test/theme_test.dart` holds [english] to.
@immutable
final class BuiltInLabels {
  const BuiltInLabels({
    // keep-sorted start
    required this.back,
    required this.breadcrumb,
    required this.clear,
    required this.close,
    required this.dismiss,
    required this.done,
    required this.end,
    required this.nextMonth,
    required this.nextPage,
    required this.noMatches,
    required this.pagination,
    required this.previousMonth,
    required this.previousPage,
    required this.sortedAscending,
    required this.sortedDescending,
    required this.start,
    // keep-sorted end
  });

  static const english = BuiltInLabels(
    // keep-sorted start
    back: 'Back',
    breadcrumb: 'Breadcrumb',
    clear: 'Clear',
    close: 'Close',
    dismiss: 'Dismiss',
    done: 'Done',
    end: 'End',
    nextMonth: 'Next month',
    nextPage: 'Next page',
    noMatches: 'No matches',
    pagination: 'Pagination',
    previousMonth: 'Previous month',
    previousPage: 'Previous page',
    sortedAscending: 'Sorted ascending',
    sortedDescending: 'Sorted descending',
    start: 'Start',
    // keep-sorted end
  );

  // keep-sorted start
  final String back;
  final String breadcrumb;
  final String clear;
  final String close;
  final String dismiss;
  final String done;
  final String end;
  final String nextMonth;
  final String nextPage;
  final String noMatches;
  final String pagination;
  final String previousMonth;
  final String previousPage;
  final String sortedAscending;
  final String sortedDescending;
  final String start;
  // keep-sorted end

  /// The labels by key, as the contract lists them.
  Map<String, String> toMap() => {
    // keep-sorted start
    'back': back,
    'breadcrumb': breadcrumb,
    'clear': clear,
    'close': close,
    'dismiss': dismiss,
    'done': done,
    'end': end,
    'nextMonth': nextMonth,
    'nextPage': nextPage,
    'noMatches': noMatches,
    'pagination': pagination,
    'previousMonth': previousMonth,
    'previousPage': previousPage,
    'sortedAscending': sortedAscending,
    'sortedDescending': sortedDescending,
    'start': start,
    // keep-sorted end
  };

  /// These labels with every one [inner] gives in place of this one's.
  BuiltInLabels merge(ComponentLabels inner) => BuiltInLabels(
    // keep-sorted start
    back: inner.back ?? back,
    breadcrumb: inner.breadcrumb ?? breadcrumb,
    clear: inner.clear ?? clear,
    close: inner.close ?? close,
    dismiss: inner.dismiss ?? dismiss,
    done: inner.done ?? done,
    end: inner.end ?? end,
    nextMonth: inner.nextMonth ?? nextMonth,
    nextPage: inner.nextPage ?? nextPage,
    noMatches: inner.noMatches ?? noMatches,
    pagination: inner.pagination ?? pagination,
    previousMonth: inner.previousMonth ?? previousMonth,
    previousPage: inner.previousPage ?? previousPage,
    sortedAscending: inner.sortedAscending ?? sortedAscending,
    sortedDescending: inner.sortedDescending ?? sortedDescending,
    start: inner.start ?? start,
    // keep-sorted end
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
