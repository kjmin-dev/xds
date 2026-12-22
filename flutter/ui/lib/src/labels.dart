// The names the components give their own parts, in the app's language: a sheet's close action,
// a top bar's back button, a banner's dismiss button. The web libraries', React Native's,
// Compose's and GPUI's `Labels` take the same keys, with the same English defaults.

import 'package:flutter/widgets.dart';

import 'tokens/tokens.g.dart';

/// The labels the components inside [Labels] give their own parts, by key. A label left null
/// keeps the one of the [Labels] around this one, or else the English one.
@immutable
final class ComponentLabels {
  const ComponentLabels({
    // keep-sorted start
    this.approve,
    this.attach,
    this.back,
    this.breadcrumb,
    this.browseFiles,
    this.cancel,
    this.clear,
    this.close,
    this.collapse,
    this.collapseRow,
    this.colorArea,
    this.columns,
    this.confirm,
    this.copied,
    this.copy,
    this.decrement,
    this.dismiss,
    this.done,
    this.dropFiles,
    this.edit,
    this.editCell,
    this.end,
    this.expand,
    this.expandRow,
    this.filterColumn,
    this.helpful,
    this.hexColor,
    this.hue,
    this.increment,
    this.jumpToLatest,
    this.moreActions,
    this.nextBranch,
    this.nextMonth,
    this.nextPage,
    this.nextSlide,
    this.noMatches,
    this.notHelpful,
    this.pagination,
    this.pinDigit,
    this.previousBranch,
    this.previousMonth,
    this.previousPage,
    this.previousSlide,
    this.reasoning,
    this.regenerate,
    this.reject,
    this.removeItem,
    this.resizeColumn,
    this.resizePane,
    this.selectAll,
    this.selectRow,
    this.send,
    this.sortedAscending,
    this.sortedDescending,
    this.sources,
    this.start,
    this.stepCompleted,
    this.stop,
    // keep-sorted end
  });

  /// Builds [ComponentLabels] from a generated [LabelPreset].
  factory ComponentLabels.fromPreset(LabelPreset preset) => ComponentLabels(
    // keep-sorted start
    approve: preset.approve,
    attach: preset.attach,
    back: preset.back,
    breadcrumb: preset.breadcrumb,
    browseFiles: preset.browseFiles,
    cancel: preset.cancel,
    clear: preset.clear,
    close: preset.close,
    collapse: preset.collapse,
    collapseRow: preset.collapseRow,
    colorArea: preset.colorArea,
    columns: preset.columns,
    confirm: preset.confirm,
    copied: preset.copied,
    copy: preset.copy,
    decrement: preset.decrement,
    dismiss: preset.dismiss,
    done: preset.done,
    dropFiles: preset.dropFiles,
    edit: preset.edit,
    editCell: preset.editCell,
    end: preset.end,
    expand: preset.expand,
    expandRow: preset.expandRow,
    filterColumn: preset.filterColumn,
    helpful: preset.helpful,
    hexColor: preset.hexColor,
    hue: preset.hue,
    increment: preset.increment,
    jumpToLatest: preset.jumpToLatest,
    moreActions: preset.moreActions,
    nextBranch: preset.nextBranch,
    nextMonth: preset.nextMonth,
    nextPage: preset.nextPage,
    nextSlide: preset.nextSlide,
    noMatches: preset.noMatches,
    notHelpful: preset.notHelpful,
    pagination: preset.pagination,
    pinDigit: preset.pinDigit,
    previousBranch: preset.previousBranch,
    previousMonth: preset.previousMonth,
    previousPage: preset.previousPage,
    previousSlide: preset.previousSlide,
    reasoning: preset.reasoning,
    regenerate: preset.regenerate,
    reject: preset.reject,
    removeItem: preset.removeItem,
    resizeColumn: preset.resizeColumn,
    resizePane: preset.resizePane,
    selectAll: preset.selectAll,
    selectRow: preset.selectRow,
    send: preset.send,
    sortedAscending: preset.sortedAscending,
    sortedDescending: preset.sortedDescending,
    sources: preset.sources,
    start: preset.start,
    stepCompleted: preset.stepCompleted,
    stop: preset.stop,
    // keep-sorted end
  );

  /// Returns the built-in component labels for [locale].
  factory ComponentLabels.forPreset(LabelLocale locale) =>
      ComponentLabels.fromPreset(locale.preset);

  /// Resolves a BCP-47 locale tag (such as `'ko-KR'` or `'zh-CN'`) to built-in labels.
  factory ComponentLabels.forLocale(String tag) =>
      ComponentLabels.forPreset(LabelLocale.fromTag(tag));

  /// Resolves a Flutter [Locale] to built-in component labels.
  factory ComponentLabels.forFlutterLocale(Locale locale) =>
      ComponentLabels.forLocale(locale.toLanguageTag());

  // keep-sorted start
  final String? approve;
  final String? attach;
  final String? back;
  final String? breadcrumb;
  final String? browseFiles;
  final String? cancel;
  final String? clear;
  final String? close;
  final String? collapse;
  final String? collapseRow;
  final String? colorArea;
  final String? columns;
  final String? confirm;
  final String? copied;
  final String? copy;
  final String? decrement;
  final String? dismiss;
  final String? done;
  final String? dropFiles;
  final String? edit;
  final String? editCell;
  final String? end;
  final String? expand;
  final String? expandRow;
  final String? filterColumn;
  final String? helpful;
  final String? hexColor;
  final String? hue;
  final String? increment;
  final String? jumpToLatest;
  final String? moreActions;
  final String? nextBranch;
  final String? nextMonth;
  final String? nextPage;
  final String? nextSlide;
  final String? noMatches;
  final String? notHelpful;
  final String? pagination;
  final String? pinDigit;
  final String? previousBranch;
  final String? previousMonth;
  final String? previousPage;
  final String? previousSlide;
  final String? reasoning;
  final String? regenerate;
  final String? reject;
  final String? removeItem;
  final String? resizeColumn;
  final String? resizePane;
  final String? selectAll;
  final String? selectRow;
  final String? send;
  final String? sortedAscending;
  final String? sortedDescending;
  final String? sources;
  final String? start;
  final String? stepCompleted;
  final String? stop;
  // keep-sorted end

  List<String?> get _values => [
    // keep-sorted start
    approve,
    attach,
    back,
    breadcrumb,
    browseFiles,
    cancel,
    clear,
    close,
    collapse,
    collapseRow,
    colorArea,
    columns,
    confirm,
    copied,
    copy,
    decrement,
    dismiss,
    done,
    dropFiles,
    edit,
    editCell,
    end,
    expand,
    expandRow,
    filterColumn,
    helpful,
    hexColor,
    hue,
    increment,
    jumpToLatest,
    moreActions,
    nextBranch,
    nextMonth,
    nextPage,
    nextSlide,
    noMatches,
    notHelpful,
    pagination,
    pinDigit,
    previousBranch,
    previousMonth,
    previousPage,
    previousSlide,
    reasoning,
    regenerate,
    reject,
    removeItem,
    resizeColumn,
    resizePane,
    selectAll,
    selectRow,
    send,
    sortedAscending,
    sortedDescending,
    sources,
    start,
    stepCompleted,
    stop,
    // keep-sorted end
  ];

  ComponentLabels copyWith({
    // keep-sorted start
    String? approve,
    String? attach,
    String? back,
    String? breadcrumb,
    String? browseFiles,
    String? cancel,
    String? clear,
    String? close,
    String? collapse,
    String? collapseRow,
    String? colorArea,
    String? columns,
    String? confirm,
    String? copied,
    String? copy,
    String? decrement,
    String? dismiss,
    String? done,
    String? dropFiles,
    String? edit,
    String? editCell,
    String? end,
    String? expand,
    String? expandRow,
    String? filterColumn,
    String? helpful,
    String? hexColor,
    String? hue,
    String? increment,
    String? jumpToLatest,
    String? moreActions,
    String? nextBranch,
    String? nextMonth,
    String? nextPage,
    String? nextSlide,
    String? noMatches,
    String? notHelpful,
    String? pagination,
    String? pinDigit,
    String? previousBranch,
    String? previousMonth,
    String? previousPage,
    String? previousSlide,
    String? reasoning,
    String? regenerate,
    String? reject,
    String? removeItem,
    String? resizeColumn,
    String? resizePane,
    String? selectAll,
    String? selectRow,
    String? send,
    String? sortedAscending,
    String? sortedDescending,
    String? sources,
    String? start,
    String? stepCompleted,
    String? stop,
    // keep-sorted end
  }) => ComponentLabels(
    // keep-sorted start
    approve: approve ?? this.approve,
    attach: attach ?? this.attach,
    back: back ?? this.back,
    breadcrumb: breadcrumb ?? this.breadcrumb,
    browseFiles: browseFiles ?? this.browseFiles,
    cancel: cancel ?? this.cancel,
    clear: clear ?? this.clear,
    close: close ?? this.close,
    collapse: collapse ?? this.collapse,
    collapseRow: collapseRow ?? this.collapseRow,
    colorArea: colorArea ?? this.colorArea,
    columns: columns ?? this.columns,
    confirm: confirm ?? this.confirm,
    copied: copied ?? this.copied,
    copy: copy ?? this.copy,
    decrement: decrement ?? this.decrement,
    dismiss: dismiss ?? this.dismiss,
    done: done ?? this.done,
    dropFiles: dropFiles ?? this.dropFiles,
    edit: edit ?? this.edit,
    editCell: editCell ?? this.editCell,
    end: end ?? this.end,
    expand: expand ?? this.expand,
    expandRow: expandRow ?? this.expandRow,
    filterColumn: filterColumn ?? this.filterColumn,
    helpful: helpful ?? this.helpful,
    hexColor: hexColor ?? this.hexColor,
    hue: hue ?? this.hue,
    increment: increment ?? this.increment,
    jumpToLatest: jumpToLatest ?? this.jumpToLatest,
    moreActions: moreActions ?? this.moreActions,
    nextBranch: nextBranch ?? this.nextBranch,
    nextMonth: nextMonth ?? this.nextMonth,
    nextPage: nextPage ?? this.nextPage,
    nextSlide: nextSlide ?? this.nextSlide,
    noMatches: noMatches ?? this.noMatches,
    notHelpful: notHelpful ?? this.notHelpful,
    pagination: pagination ?? this.pagination,
    pinDigit: pinDigit ?? this.pinDigit,
    previousBranch: previousBranch ?? this.previousBranch,
    previousMonth: previousMonth ?? this.previousMonth,
    previousPage: previousPage ?? this.previousPage,
    previousSlide: previousSlide ?? this.previousSlide,
    reasoning: reasoning ?? this.reasoning,
    regenerate: regenerate ?? this.regenerate,
    reject: reject ?? this.reject,
    removeItem: removeItem ?? this.removeItem,
    resizeColumn: resizeColumn ?? this.resizeColumn,
    resizePane: resizePane ?? this.resizePane,
    selectAll: selectAll ?? this.selectAll,
    selectRow: selectRow ?? this.selectRow,
    send: send ?? this.send,
    sortedAscending: sortedAscending ?? this.sortedAscending,
    sortedDescending: sortedDescending ?? this.sortedDescending,
    sources: sources ?? this.sources,
    start: start ?? this.start,
    stepCompleted: stepCompleted ?? this.stepCompleted,
    stop: stop ?? this.stop,
    // keep-sorted end
  );

  @override
  bool operator ==(Object other) {
    if (identical(this, other)) return true;
    if (other is! ComponentLabels) return false;
    final a = _values, b = other._values;
    for (var i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }

  @override
  int get hashCode => Object.hashAll(_values);
}

/// The labels in effect, every one of them given: what [Labels.of] returns. `labels` in
/// design/components.json lists the same keys and the English ones, which
/// `test/theme_test.dart` holds [english] to.
@immutable
final class BuiltInLabels {
  const BuiltInLabels({
    // keep-sorted start
    required this.approve,
    required this.attach,
    required this.back,
    required this.breadcrumb,
    required this.browseFiles,
    required this.cancel,
    required this.clear,
    required this.close,
    required this.collapse,
    required this.collapseRow,
    required this.colorArea,
    required this.columns,
    required this.confirm,
    required this.copied,
    required this.copy,
    required this.decrement,
    required this.dismiss,
    required this.done,
    required this.dropFiles,
    required this.edit,
    required this.editCell,
    required this.end,
    required this.expand,
    required this.expandRow,
    required this.filterColumn,
    required this.helpful,
    required this.hexColor,
    required this.hue,
    required this.increment,
    required this.jumpToLatest,
    required this.moreActions,
    required this.nextBranch,
    required this.nextMonth,
    required this.nextPage,
    required this.nextSlide,
    required this.noMatches,
    required this.notHelpful,
    required this.pagination,
    required this.pinDigit,
    required this.previousBranch,
    required this.previousMonth,
    required this.previousPage,
    required this.previousSlide,
    required this.reasoning,
    required this.regenerate,
    required this.reject,
    required this.removeItem,
    required this.resizeColumn,
    required this.resizePane,
    required this.selectAll,
    required this.selectRow,
    required this.send,
    required this.sortedAscending,
    required this.sortedDescending,
    required this.sources,
    required this.start,
    required this.stepCompleted,
    required this.stop,
    // keep-sorted end
  });

  static const english = BuiltInLabels(
    // keep-sorted start
    approve: 'Approve',
    attach: 'Attach',
    back: 'Back',
    breadcrumb: 'Breadcrumb',
    browseFiles: 'Choose files',
    cancel: 'Cancel',
    clear: 'Clear',
    close: 'Close',
    collapse: 'Collapse',
    collapseRow: 'Collapse row',
    colorArea: 'Color area',
    columns: 'Columns',
    confirm: 'Confirm',
    copied: 'Copied',
    copy: 'Copy',
    decrement: 'Decrease',
    dismiss: 'Dismiss',
    done: 'Done',
    dropFiles: 'Drop files here',
    edit: 'Edit',
    editCell: 'Edit cell',
    end: 'End',
    expand: 'Expand',
    expandRow: 'Expand row',
    filterColumn: 'Filter column',
    helpful: 'Helpful',
    hexColor: 'Hex color',
    hue: 'Hue',
    increment: 'Increase',
    jumpToLatest: 'Jump to latest',
    moreActions: 'More actions',
    nextBranch: 'Next branch',
    nextMonth: 'Next month',
    nextPage: 'Next page',
    nextSlide: 'Next slide',
    noMatches: 'No matches',
    notHelpful: 'Not helpful',
    pagination: 'Pagination',
    pinDigit: 'Digit {index} of {length}',
    previousBranch: 'Previous branch',
    previousMonth: 'Previous month',
    previousPage: 'Previous page',
    previousSlide: 'Previous slide',
    reasoning: 'Reasoning',
    regenerate: 'Regenerate',
    reject: 'Reject',
    removeItem: 'Remove {name}',
    resizeColumn: 'Resize column',
    resizePane: 'Resize pane',
    selectAll: 'Select all',
    selectRow: 'Select row',
    send: 'Send',
    sortedAscending: 'Sorted ascending',
    sortedDescending: 'Sorted descending',
    sources: 'Sources',
    start: 'Start',
    stepCompleted: 'Completed',
    stop: 'Stop',
    // keep-sorted end
  );

  // keep-sorted start
  final String approve;
  final String attach;
  final String back;
  final String breadcrumb;
  final String browseFiles;
  final String cancel;
  final String clear;
  final String close;
  final String collapse;
  final String collapseRow;
  final String colorArea;
  final String columns;
  final String confirm;
  final String copied;
  final String copy;
  final String decrement;
  final String dismiss;
  final String done;
  final String dropFiles;
  final String edit;
  final String editCell;
  final String end;
  final String expand;
  final String expandRow;
  final String filterColumn;
  final String helpful;
  final String hexColor;
  final String hue;
  final String increment;
  final String jumpToLatest;
  final String moreActions;
  final String nextBranch;
  final String nextMonth;
  final String nextPage;
  final String nextSlide;
  final String noMatches;
  final String notHelpful;
  final String pagination;
  final String pinDigit;
  final String previousBranch;
  final String previousMonth;
  final String previousPage;
  final String previousSlide;
  final String reasoning;
  final String regenerate;
  final String reject;
  final String removeItem;
  final String resizeColumn;
  final String resizePane;
  final String selectAll;
  final String selectRow;
  final String send;
  final String sortedAscending;
  final String sortedDescending;
  final String sources;
  final String start;
  final String stepCompleted;
  final String stop;
  // keep-sorted end

  /// Formats [removeItem] for a specific item [name].
  String formatRemoveItem(String name) => removeItem.replaceAll('{name}', name);

  /// The labels by key, as the contract lists them.
  Map<String, String> toMap() => {
    // keep-sorted start
    'approve': approve,
    'attach': attach,
    'back': back,
    'breadcrumb': breadcrumb,
    'browseFiles': browseFiles,
    'cancel': cancel,
    'clear': clear,
    'close': close,
    'collapse': collapse,
    'collapseRow': collapseRow,
    'colorArea': colorArea,
    'columns': columns,
    'confirm': confirm,
    'copied': copied,
    'copy': copy,
    'decrement': decrement,
    'dismiss': dismiss,
    'done': done,
    'dropFiles': dropFiles,
    'edit': edit,
    'editCell': editCell,
    'end': end,
    'expand': expand,
    'expandRow': expandRow,
    'filterColumn': filterColumn,
    'helpful': helpful,
    'hexColor': hexColor,
    'hue': hue,
    'increment': increment,
    'jumpToLatest': jumpToLatest,
    'moreActions': moreActions,
    'nextBranch': nextBranch,
    'nextMonth': nextMonth,
    'nextPage': nextPage,
    'nextSlide': nextSlide,
    'noMatches': noMatches,
    'notHelpful': notHelpful,
    'pagination': pagination,
    'pinDigit': pinDigit,
    'previousBranch': previousBranch,
    'previousMonth': previousMonth,
    'previousPage': previousPage,
    'previousSlide': previousSlide,
    'reasoning': reasoning,
    'regenerate': regenerate,
    'reject': reject,
    'removeItem': removeItem,
    'resizeColumn': resizeColumn,
    'resizePane': resizePane,
    'selectAll': selectAll,
    'selectRow': selectRow,
    'send': send,
    'sortedAscending': sortedAscending,
    'sortedDescending': sortedDescending,
    'sources': sources,
    'start': start,
    'stepCompleted': stepCompleted,
    'stop': stop,
    // keep-sorted end
  };

  BuiltInLabels copyWith({
    // keep-sorted start
    String? approve,
    String? attach,
    String? back,
    String? breadcrumb,
    String? browseFiles,
    String? cancel,
    String? clear,
    String? close,
    String? collapse,
    String? collapseRow,
    String? colorArea,
    String? columns,
    String? confirm,
    String? copied,
    String? copy,
    String? decrement,
    String? dismiss,
    String? done,
    String? dropFiles,
    String? edit,
    String? editCell,
    String? end,
    String? expand,
    String? expandRow,
    String? filterColumn,
    String? helpful,
    String? hexColor,
    String? hue,
    String? increment,
    String? jumpToLatest,
    String? moreActions,
    String? nextBranch,
    String? nextMonth,
    String? nextPage,
    String? nextSlide,
    String? noMatches,
    String? notHelpful,
    String? pagination,
    String? pinDigit,
    String? previousBranch,
    String? previousMonth,
    String? previousPage,
    String? previousSlide,
    String? reasoning,
    String? regenerate,
    String? reject,
    String? removeItem,
    String? resizeColumn,
    String? resizePane,
    String? selectAll,
    String? selectRow,
    String? send,
    String? sortedAscending,
    String? sortedDescending,
    String? sources,
    String? start,
    String? stepCompleted,
    String? stop,
    // keep-sorted end
  }) => merge(
    ComponentLabels(
      // keep-sorted start
      approve: approve,
      attach: attach,
      back: back,
      breadcrumb: breadcrumb,
      browseFiles: browseFiles,
      cancel: cancel,
      clear: clear,
      close: close,
      collapse: collapse,
      collapseRow: collapseRow,
      colorArea: colorArea,
      columns: columns,
      confirm: confirm,
      copied: copied,
      copy: copy,
      decrement: decrement,
      dismiss: dismiss,
      done: done,
      dropFiles: dropFiles,
      edit: edit,
      editCell: editCell,
      end: end,
      expand: expand,
      expandRow: expandRow,
      filterColumn: filterColumn,
      helpful: helpful,
      hexColor: hexColor,
      hue: hue,
      increment: increment,
      jumpToLatest: jumpToLatest,
      moreActions: moreActions,
      nextBranch: nextBranch,
      nextMonth: nextMonth,
      nextPage: nextPage,
      nextSlide: nextSlide,
      noMatches: noMatches,
      notHelpful: notHelpful,
      pagination: pagination,
      pinDigit: pinDigit,
      previousBranch: previousBranch,
      previousMonth: previousMonth,
      previousPage: previousPage,
      previousSlide: previousSlide,
      reasoning: reasoning,
      regenerate: regenerate,
      reject: reject,
      removeItem: removeItem,
      resizeColumn: resizeColumn,
      resizePane: resizePane,
      selectAll: selectAll,
      selectRow: selectRow,
      send: send,
      sortedAscending: sortedAscending,
      sortedDescending: sortedDescending,
      sources: sources,
      start: start,
      stepCompleted: stepCompleted,
      stop: stop,
      // keep-sorted end
    ),
  );

  /// These labels with every one [inner] gives in place of this one's.
  BuiltInLabels merge(ComponentLabels inner) => BuiltInLabels(
    // keep-sorted start
    approve: inner.approve ?? approve,
    attach: inner.attach ?? attach,
    back: inner.back ?? back,
    breadcrumb: inner.breadcrumb ?? breadcrumb,
    browseFiles: inner.browseFiles ?? browseFiles,
    cancel: inner.cancel ?? cancel,
    clear: inner.clear ?? clear,
    close: inner.close ?? close,
    collapse: inner.collapse ?? collapse,
    collapseRow: inner.collapseRow ?? collapseRow,
    colorArea: inner.colorArea ?? colorArea,
    columns: inner.columns ?? columns,
    confirm: inner.confirm ?? confirm,
    copied: inner.copied ?? copied,
    copy: inner.copy ?? copy,
    decrement: inner.decrement ?? decrement,
    dismiss: inner.dismiss ?? dismiss,
    done: inner.done ?? done,
    dropFiles: inner.dropFiles ?? dropFiles,
    edit: inner.edit ?? edit,
    editCell: inner.editCell ?? editCell,
    end: inner.end ?? end,
    expand: inner.expand ?? expand,
    expandRow: inner.expandRow ?? expandRow,
    filterColumn: inner.filterColumn ?? filterColumn,
    helpful: inner.helpful ?? helpful,
    hexColor: inner.hexColor ?? hexColor,
    hue: inner.hue ?? hue,
    increment: inner.increment ?? increment,
    jumpToLatest: inner.jumpToLatest ?? jumpToLatest,
    moreActions: inner.moreActions ?? moreActions,
    nextBranch: inner.nextBranch ?? nextBranch,
    nextMonth: inner.nextMonth ?? nextMonth,
    nextPage: inner.nextPage ?? nextPage,
    nextSlide: inner.nextSlide ?? nextSlide,
    noMatches: inner.noMatches ?? noMatches,
    notHelpful: inner.notHelpful ?? notHelpful,
    pagination: inner.pagination ?? pagination,
    pinDigit: inner.pinDigit ?? pinDigit,
    previousBranch: inner.previousBranch ?? previousBranch,
    previousMonth: inner.previousMonth ?? previousMonth,
    previousPage: inner.previousPage ?? previousPage,
    previousSlide: inner.previousSlide ?? previousSlide,
    reasoning: inner.reasoning ?? reasoning,
    regenerate: inner.regenerate ?? regenerate,
    reject: inner.reject ?? reject,
    removeItem: inner.removeItem ?? removeItem,
    resizeColumn: inner.resizeColumn ?? resizeColumn,
    resizePane: inner.resizePane ?? resizePane,
    selectAll: inner.selectAll ?? selectAll,
    selectRow: inner.selectRow ?? selectRow,
    send: inner.send ?? send,
    sortedAscending: inner.sortedAscending ?? sortedAscending,
    sortedDescending: inner.sortedDescending ?? sortedDescending,
    sources: inner.sources ?? sources,
    start: inner.start ?? start,
    stepCompleted: inner.stepCompleted ?? stepCompleted,
    stop: inner.stop ?? stop,
    // keep-sorted end
  );

  /// The labels in effect, every one of them given.
  factory BuiltInLabels.fromPreset(LabelPreset preset) => BuiltInLabels(
    // keep-sorted start
    approve: preset.approve,
    attach: preset.attach,
    back: preset.back,
    breadcrumb: preset.breadcrumb,
    browseFiles: preset.browseFiles,
    cancel: preset.cancel,
    clear: preset.clear,
    close: preset.close,
    collapse: preset.collapse,
    collapseRow: preset.collapseRow,
    colorArea: preset.colorArea,
    columns: preset.columns,
    confirm: preset.confirm,
    copied: preset.copied,
    copy: preset.copy,
    decrement: preset.decrement,
    dismiss: preset.dismiss,
    done: preset.done,
    dropFiles: preset.dropFiles,
    edit: preset.edit,
    editCell: preset.editCell,
    end: preset.end,
    expand: preset.expand,
    expandRow: preset.expandRow,
    filterColumn: preset.filterColumn,
    helpful: preset.helpful,
    hexColor: preset.hexColor,
    hue: preset.hue,
    increment: preset.increment,
    jumpToLatest: preset.jumpToLatest,
    moreActions: preset.moreActions,
    nextBranch: preset.nextBranch,
    nextMonth: preset.nextMonth,
    nextPage: preset.nextPage,
    nextSlide: preset.nextSlide,
    noMatches: preset.noMatches,
    notHelpful: preset.notHelpful,
    pagination: preset.pagination,
    pinDigit: preset.pinDigit,
    previousBranch: preset.previousBranch,
    previousMonth: preset.previousMonth,
    previousPage: preset.previousPage,
    previousSlide: preset.previousSlide,
    reasoning: preset.reasoning,
    regenerate: preset.regenerate,
    reject: preset.reject,
    removeItem: preset.removeItem,
    resizeColumn: preset.resizeColumn,
    resizePane: preset.resizePane,
    selectAll: preset.selectAll,
    selectRow: preset.selectRow,
    send: preset.send,
    sortedAscending: preset.sortedAscending,
    sortedDescending: preset.sortedDescending,
    sources: preset.sources,
    start: preset.start,
    stepCompleted: preset.stepCompleted,
    stop: preset.stop,
    // keep-sorted end
  );

  /// Returns the built-in labels for [locale].
  factory BuiltInLabels.forPreset(LabelLocale locale) =>
      BuiltInLabels.fromPreset(locale.preset);

  /// Resolves a BCP-47 locale tag (such as `'ko-KR'` or `'ar-SA'`) to built-in labels.
  factory BuiltInLabels.forLocale(String tag) =>
      BuiltInLabels.forPreset(LabelLocale.fromTag(tag));

  @override
  bool operator ==(Object other) {
    if (identical(this, other)) return true;
    if (other is! BuiltInLabels) return false;
    final a = toMap(), b = other.toMap();
    return a.keys.every((key) => a[key] == b[key]);
  }

  @override
  int get hashCode => Object.hashAll(toMap().values);
}

/// Returns the [TextDirection] (`ltr` or `rtl`) for a BCP-47 locale tag.
TextDirection directionForLocale(String tag) =>
    LabelLocale.fromTag(tag).direction == LocaleDirection.rtl
    ? TextDirection.rtl
    : TextDirection.ltr;

/// Gives the components inside it the names of their own parts:
/// `Labels(locale: 'ko', value: ComponentLabels(dismiss: '숨기기'), child: ...)`. A label passed to
/// a component wins. One inside another replaces only the labels it names (or switches to
/// [locale] when given). A sheet or a dialog takes the labels of the place it opened from.
class Labels extends StatelessWidget {
  const Labels({
    super.key,
    this.locale,
    this.applyDirection = false,
    this.value = const ComponentLabels(),
    required this.child,
  });

  final String? locale;
  final bool applyDirection;
  final ComponentLabels value;
  final Widget child;

  /// The labels in effect where [context] is.
  static BuiltInLabels of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_LabelsScope>()?.value ??
      BuiltInLabels.english;

  @override
  Widget build(BuildContext context) {
    final base = locale != null
        ? BuiltInLabels.forLocale(locale!)
        : of(context);
    final scoped = _LabelsScope(value: base.merge(value), child: child);
    if (applyDirection && locale != null) {
      return Directionality(
        textDirection: directionForLocale(locale!),
        child: scoped,
      );
    }
    return scoped;
  }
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
