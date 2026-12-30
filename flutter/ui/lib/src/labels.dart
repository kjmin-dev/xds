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
    this.approved,
    this.assistant,
    this.attach,
    this.back,
    this.breadcrumb,
    this.browseFiles,
    this.cancel,
    this.choose,
    this.clear,
    this.close,
    this.collapse,
    this.collapseRow,
    this.colorArea,
    this.columns,
    this.complete,
    this.confirm,
    this.copied,
    this.copy,
    this.createOption,
    this.dateField,
    this.decrement,
    this.dismiss,
    this.done,
    this.dropFiles,
    this.edit,
    this.editCell,
    this.edited,
    this.end,
    this.expand,
    this.expandRow,
    this.filterColumn,
    this.finish,
    this.helpful,
    this.hexColor,
    this.hue,
    this.increment,
    this.jumpToLatest,
    this.model,
    this.moreActions,
    this.moveColumn,
    this.moveDown,
    this.moveUp,
    this.navigation,
    this.next,
    this.nextBranch,
    this.nextMonth,
    this.nextPage,
    this.nextSlide,
    this.noMatches,
    this.notHelpful,
    this.optional,
    this.pagination,
    this.pinDigit,
    this.preview,
    this.previousBranch,
    this.previousMonth,
    this.previousPage,
    this.previousSlide,
    this.reasoning,
    this.refresh,
    this.regenerate,
    this.reject,
    this.rejected,
    this.removeItem,
    this.resizeColumn,
    this.resizePane,
    this.riskHigh,
    this.riskLow,
    this.riskMedium,
    this.selectAll,
    this.selectRow,
    this.send,
    this.showLess,
    this.showMore,
    this.skip,
    this.sortedAscending,
    this.sortedDescending,
    this.sources,
    this.start,
    this.stateCollapsed,
    this.stateExpanded,
    this.stateLoading,
    this.stateSelected,
    this.statusError,
    this.statusPending,
    this.statusRunning,
    this.statusSuccess,
    this.stepCompleted,
    this.stepProgress,
    this.stop,
    this.system,
    this.timeField,
    this.toolInput,
    this.toolOutput,
    this.trend,
    this.user,
    this.zoom,
    // keep-sorted end
  });

  /// Builds [ComponentLabels] from a generated [LabelPreset].
  factory ComponentLabels.fromPreset(LabelPreset preset) => ComponentLabels(
    // keep-sorted start
    approve: preset.approve,
    approved: preset.approved,
    assistant: preset.assistant,
    attach: preset.attach,
    back: preset.back,
    breadcrumb: preset.breadcrumb,
    browseFiles: preset.browseFiles,
    cancel: preset.cancel,
    choose: preset.choose,
    clear: preset.clear,
    close: preset.close,
    collapse: preset.collapse,
    collapseRow: preset.collapseRow,
    colorArea: preset.colorArea,
    columns: preset.columns,
    complete: preset.complete,
    confirm: preset.confirm,
    copied: preset.copied,
    copy: preset.copy,
    createOption: preset.createOption,
    dateField: preset.dateField,
    decrement: preset.decrement,
    dismiss: preset.dismiss,
    done: preset.done,
    dropFiles: preset.dropFiles,
    edit: preset.edit,
    editCell: preset.editCell,
    edited: preset.edited,
    end: preset.end,
    expand: preset.expand,
    expandRow: preset.expandRow,
    filterColumn: preset.filterColumn,
    finish: preset.finish,
    helpful: preset.helpful,
    hexColor: preset.hexColor,
    hue: preset.hue,
    increment: preset.increment,
    jumpToLatest: preset.jumpToLatest,
    model: preset.model,
    moreActions: preset.moreActions,
    moveColumn: preset.moveColumn,
    moveDown: preset.moveDown,
    moveUp: preset.moveUp,
    navigation: preset.navigation,
    next: preset.next,
    nextBranch: preset.nextBranch,
    nextMonth: preset.nextMonth,
    nextPage: preset.nextPage,
    nextSlide: preset.nextSlide,
    noMatches: preset.noMatches,
    notHelpful: preset.notHelpful,
    optional: preset.optional,
    pagination: preset.pagination,
    pinDigit: preset.pinDigit,
    preview: preset.preview,
    previousBranch: preset.previousBranch,
    previousMonth: preset.previousMonth,
    previousPage: preset.previousPage,
    previousSlide: preset.previousSlide,
    reasoning: preset.reasoning,
    refresh: preset.refresh,
    regenerate: preset.regenerate,
    reject: preset.reject,
    rejected: preset.rejected,
    removeItem: preset.removeItem,
    resizeColumn: preset.resizeColumn,
    resizePane: preset.resizePane,
    riskHigh: preset.riskHigh,
    riskLow: preset.riskLow,
    riskMedium: preset.riskMedium,
    selectAll: preset.selectAll,
    selectRow: preset.selectRow,
    send: preset.send,
    showLess: preset.showLess,
    showMore: preset.showMore,
    skip: preset.skip,
    sortedAscending: preset.sortedAscending,
    sortedDescending: preset.sortedDescending,
    sources: preset.sources,
    start: preset.start,
    stateCollapsed: preset.stateCollapsed,
    stateExpanded: preset.stateExpanded,
    stateLoading: preset.stateLoading,
    stateSelected: preset.stateSelected,
    statusError: preset.statusError,
    statusPending: preset.statusPending,
    statusRunning: preset.statusRunning,
    statusSuccess: preset.statusSuccess,
    stepCompleted: preset.stepCompleted,
    stepProgress: preset.stepProgress,
    stop: preset.stop,
    system: preset.system,
    timeField: preset.timeField,
    toolInput: preset.toolInput,
    toolOutput: preset.toolOutput,
    trend: preset.trend,
    user: preset.user,
    zoom: preset.zoom,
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
  final String? approved;
  final String? assistant;
  final String? attach;
  final String? back;
  final String? breadcrumb;
  final String? browseFiles;
  final String? cancel;
  final String? choose;
  final String? clear;
  final String? close;
  final String? collapse;
  final String? collapseRow;
  final String? colorArea;
  final String? columns;
  final String? complete;
  final String? confirm;
  final String? copied;
  final String? copy;
  final String? createOption;
  final String? dateField;
  final String? decrement;
  final String? dismiss;
  final String? done;
  final String? dropFiles;
  final String? edit;
  final String? editCell;
  final String? edited;
  final String? end;
  final String? expand;
  final String? expandRow;
  final String? filterColumn;
  final String? finish;
  final String? helpful;
  final String? hexColor;
  final String? hue;
  final String? increment;
  final String? jumpToLatest;
  final String? model;
  final String? moreActions;
  final String? moveColumn;
  final String? moveDown;
  final String? moveUp;
  final String? navigation;
  final String? next;
  final String? nextBranch;
  final String? nextMonth;
  final String? nextPage;
  final String? nextSlide;
  final String? noMatches;
  final String? notHelpful;
  final String? optional;
  final String? pagination;
  final String? pinDigit;
  final String? preview;
  final String? previousBranch;
  final String? previousMonth;
  final String? previousPage;
  final String? previousSlide;
  final String? reasoning;
  final String? refresh;
  final String? regenerate;
  final String? reject;
  final String? rejected;
  final String? removeItem;
  final String? resizeColumn;
  final String? resizePane;
  final String? riskHigh;
  final String? riskLow;
  final String? riskMedium;
  final String? selectAll;
  final String? selectRow;
  final String? send;
  final String? showLess;
  final String? showMore;
  final String? skip;
  final String? sortedAscending;
  final String? sortedDescending;
  final String? sources;
  final String? start;
  final String? stateCollapsed;
  final String? stateExpanded;
  final String? stateLoading;
  final String? stateSelected;
  final String? statusError;
  final String? statusPending;
  final String? statusRunning;
  final String? statusSuccess;
  final String? stepCompleted;
  final String? stepProgress;
  final String? stop;
  final String? system;
  final String? timeField;
  final String? toolInput;
  final String? toolOutput;
  final String? trend;
  final String? user;
  final String? zoom;
  // keep-sorted end

  List<String?> get _values => [
    // keep-sorted start
    approve,
    approved,
    assistant,
    attach,
    back,
    breadcrumb,
    browseFiles,
    cancel,
    choose,
    clear,
    close,
    collapse,
    collapseRow,
    colorArea,
    columns,
    complete,
    confirm,
    copied,
    copy,
    createOption,
    dateField,
    decrement,
    dismiss,
    done,
    dropFiles,
    edit,
    editCell,
    edited,
    end,
    expand,
    expandRow,
    filterColumn,
    finish,
    helpful,
    hexColor,
    hue,
    increment,
    jumpToLatest,
    model,
    moreActions,
    moveColumn,
    moveDown,
    moveUp,
    navigation,
    next,
    nextBranch,
    nextMonth,
    nextPage,
    nextSlide,
    noMatches,
    notHelpful,
    optional,
    pagination,
    pinDigit,
    preview,
    previousBranch,
    previousMonth,
    previousPage,
    previousSlide,
    reasoning,
    refresh,
    regenerate,
    reject,
    rejected,
    removeItem,
    resizeColumn,
    resizePane,
    riskHigh,
    riskLow,
    riskMedium,
    selectAll,
    selectRow,
    send,
    showLess,
    showMore,
    skip,
    sortedAscending,
    sortedDescending,
    sources,
    start,
    stateCollapsed,
    stateExpanded,
    stateLoading,
    stateSelected,
    statusError,
    statusPending,
    statusRunning,
    statusSuccess,
    stepCompleted,
    stepProgress,
    stop,
    system,
    timeField,
    toolInput,
    toolOutput,
    trend,
    user,
    zoom,
    // keep-sorted end
  ];

  ComponentLabels copyWith({
    // keep-sorted start
    String? approve,
    String? approved,
    String? assistant,
    String? attach,
    String? back,
    String? breadcrumb,
    String? browseFiles,
    String? cancel,
    String? choose,
    String? clear,
    String? close,
    String? collapse,
    String? collapseRow,
    String? colorArea,
    String? columns,
    String? complete,
    String? confirm,
    String? copied,
    String? copy,
    String? createOption,
    String? dateField,
    String? decrement,
    String? dismiss,
    String? done,
    String? dropFiles,
    String? edit,
    String? editCell,
    String? edited,
    String? end,
    String? expand,
    String? expandRow,
    String? filterColumn,
    String? finish,
    String? helpful,
    String? hexColor,
    String? hue,
    String? increment,
    String? jumpToLatest,
    String? model,
    String? moreActions,
    String? moveColumn,
    String? moveDown,
    String? moveUp,
    String? navigation,
    String? next,
    String? nextBranch,
    String? nextMonth,
    String? nextPage,
    String? nextSlide,
    String? noMatches,
    String? notHelpful,
    String? optional,
    String? pagination,
    String? pinDigit,
    String? preview,
    String? previousBranch,
    String? previousMonth,
    String? previousPage,
    String? previousSlide,
    String? reasoning,
    String? refresh,
    String? regenerate,
    String? reject,
    String? rejected,
    String? removeItem,
    String? resizeColumn,
    String? resizePane,
    String? riskHigh,
    String? riskLow,
    String? riskMedium,
    String? selectAll,
    String? selectRow,
    String? send,
    String? showLess,
    String? showMore,
    String? skip,
    String? sortedAscending,
    String? sortedDescending,
    String? sources,
    String? start,
    String? stateCollapsed,
    String? stateExpanded,
    String? stateLoading,
    String? stateSelected,
    String? statusError,
    String? statusPending,
    String? statusRunning,
    String? statusSuccess,
    String? stepCompleted,
    String? stepProgress,
    String? stop,
    String? system,
    String? timeField,
    String? toolInput,
    String? toolOutput,
    String? trend,
    String? user,
    String? zoom,
    // keep-sorted end
  }) => ComponentLabels(
    // keep-sorted start
    approve: approve ?? this.approve,
    approved: approved ?? this.approved,
    assistant: assistant ?? this.assistant,
    attach: attach ?? this.attach,
    back: back ?? this.back,
    breadcrumb: breadcrumb ?? this.breadcrumb,
    browseFiles: browseFiles ?? this.browseFiles,
    cancel: cancel ?? this.cancel,
    choose: choose ?? this.choose,
    clear: clear ?? this.clear,
    close: close ?? this.close,
    collapse: collapse ?? this.collapse,
    collapseRow: collapseRow ?? this.collapseRow,
    colorArea: colorArea ?? this.colorArea,
    columns: columns ?? this.columns,
    complete: complete ?? this.complete,
    confirm: confirm ?? this.confirm,
    copied: copied ?? this.copied,
    copy: copy ?? this.copy,
    createOption: createOption ?? this.createOption,
    dateField: dateField ?? this.dateField,
    decrement: decrement ?? this.decrement,
    dismiss: dismiss ?? this.dismiss,
    done: done ?? this.done,
    dropFiles: dropFiles ?? this.dropFiles,
    edit: edit ?? this.edit,
    editCell: editCell ?? this.editCell,
    edited: edited ?? this.edited,
    end: end ?? this.end,
    expand: expand ?? this.expand,
    expandRow: expandRow ?? this.expandRow,
    filterColumn: filterColumn ?? this.filterColumn,
    finish: finish ?? this.finish,
    helpful: helpful ?? this.helpful,
    hexColor: hexColor ?? this.hexColor,
    hue: hue ?? this.hue,
    increment: increment ?? this.increment,
    jumpToLatest: jumpToLatest ?? this.jumpToLatest,
    model: model ?? this.model,
    moreActions: moreActions ?? this.moreActions,
    moveColumn: moveColumn ?? this.moveColumn,
    moveDown: moveDown ?? this.moveDown,
    moveUp: moveUp ?? this.moveUp,
    navigation: navigation ?? this.navigation,
    next: next ?? this.next,
    nextBranch: nextBranch ?? this.nextBranch,
    nextMonth: nextMonth ?? this.nextMonth,
    nextPage: nextPage ?? this.nextPage,
    nextSlide: nextSlide ?? this.nextSlide,
    noMatches: noMatches ?? this.noMatches,
    notHelpful: notHelpful ?? this.notHelpful,
    optional: optional ?? this.optional,
    pagination: pagination ?? this.pagination,
    pinDigit: pinDigit ?? this.pinDigit,
    preview: preview ?? this.preview,
    previousBranch: previousBranch ?? this.previousBranch,
    previousMonth: previousMonth ?? this.previousMonth,
    previousPage: previousPage ?? this.previousPage,
    previousSlide: previousSlide ?? this.previousSlide,
    reasoning: reasoning ?? this.reasoning,
    refresh: refresh ?? this.refresh,
    regenerate: regenerate ?? this.regenerate,
    reject: reject ?? this.reject,
    rejected: rejected ?? this.rejected,
    removeItem: removeItem ?? this.removeItem,
    resizeColumn: resizeColumn ?? this.resizeColumn,
    resizePane: resizePane ?? this.resizePane,
    riskHigh: riskHigh ?? this.riskHigh,
    riskLow: riskLow ?? this.riskLow,
    riskMedium: riskMedium ?? this.riskMedium,
    selectAll: selectAll ?? this.selectAll,
    selectRow: selectRow ?? this.selectRow,
    send: send ?? this.send,
    showLess: showLess ?? this.showLess,
    showMore: showMore ?? this.showMore,
    skip: skip ?? this.skip,
    sortedAscending: sortedAscending ?? this.sortedAscending,
    sortedDescending: sortedDescending ?? this.sortedDescending,
    sources: sources ?? this.sources,
    start: start ?? this.start,
    stateCollapsed: stateCollapsed ?? this.stateCollapsed,
    stateExpanded: stateExpanded ?? this.stateExpanded,
    stateLoading: stateLoading ?? this.stateLoading,
    stateSelected: stateSelected ?? this.stateSelected,
    statusError: statusError ?? this.statusError,
    statusPending: statusPending ?? this.statusPending,
    statusRunning: statusRunning ?? this.statusRunning,
    statusSuccess: statusSuccess ?? this.statusSuccess,
    stepCompleted: stepCompleted ?? this.stepCompleted,
    stepProgress: stepProgress ?? this.stepProgress,
    stop: stop ?? this.stop,
    system: system ?? this.system,
    timeField: timeField ?? this.timeField,
    toolInput: toolInput ?? this.toolInput,
    toolOutput: toolOutput ?? this.toolOutput,
    trend: trend ?? this.trend,
    user: user ?? this.user,
    zoom: zoom ?? this.zoom,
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
    required this.approved,
    required this.assistant,
    required this.attach,
    required this.back,
    required this.breadcrumb,
    required this.browseFiles,
    required this.cancel,
    required this.choose,
    required this.clear,
    required this.close,
    required this.collapse,
    required this.collapseRow,
    required this.colorArea,
    required this.columns,
    required this.complete,
    required this.confirm,
    required this.copied,
    required this.copy,
    required this.createOption,
    required this.dateField,
    required this.decrement,
    required this.dismiss,
    required this.done,
    required this.dropFiles,
    required this.edit,
    required this.editCell,
    required this.edited,
    required this.end,
    required this.expand,
    required this.expandRow,
    required this.filterColumn,
    required this.finish,
    required this.helpful,
    required this.hexColor,
    required this.hue,
    required this.increment,
    required this.jumpToLatest,
    required this.model,
    required this.moreActions,
    required this.moveColumn,
    required this.moveDown,
    required this.moveUp,
    required this.navigation,
    required this.next,
    required this.nextBranch,
    required this.nextMonth,
    required this.nextPage,
    required this.nextSlide,
    required this.noMatches,
    required this.notHelpful,
    required this.optional,
    required this.pagination,
    required this.pinDigit,
    required this.preview,
    required this.previousBranch,
    required this.previousMonth,
    required this.previousPage,
    required this.previousSlide,
    required this.reasoning,
    required this.refresh,
    required this.regenerate,
    required this.reject,
    required this.rejected,
    required this.removeItem,
    required this.resizeColumn,
    required this.resizePane,
    required this.riskHigh,
    required this.riskLow,
    required this.riskMedium,
    required this.selectAll,
    required this.selectRow,
    required this.send,
    required this.showLess,
    required this.showMore,
    required this.skip,
    required this.sortedAscending,
    required this.sortedDescending,
    required this.sources,
    required this.start,
    required this.stateCollapsed,
    required this.stateExpanded,
    required this.stateLoading,
    required this.stateSelected,
    required this.statusError,
    required this.statusPending,
    required this.statusRunning,
    required this.statusSuccess,
    required this.stepCompleted,
    required this.stepProgress,
    required this.stop,
    required this.system,
    required this.timeField,
    required this.toolInput,
    required this.toolOutput,
    required this.trend,
    required this.user,
    required this.zoom,
    // keep-sorted end
  });

  static const english = BuiltInLabels(
    // keep-sorted start
    approve: 'Approve',
    approved: 'Approved',
    assistant: 'Assistant',
    attach: 'Attach',
    back: 'Back',
    breadcrumb: 'Breadcrumb',
    browseFiles: 'Choose files',
    cancel: 'Cancel',
    choose: 'Select…',
    clear: 'Clear',
    close: 'Close',
    collapse: 'Collapse',
    collapseRow: 'Collapse row',
    colorArea: 'Color area',
    columns: 'Columns',
    complete: 'Complete',
    confirm: 'Confirm',
    copied: 'Copied',
    copy: 'Copy',
    createOption: 'Create "{name}"',
    dateField: '{name} date',
    decrement: 'Decrease',
    dismiss: 'Dismiss',
    done: 'Done',
    dropFiles: 'Drop files here',
    edit: 'Edit',
    editCell: 'Edit cell',
    edited: 'Edited',
    end: 'End',
    expand: 'Expand',
    expandRow: 'Expand row',
    filterColumn: 'Filter column',
    finish: 'Finish',
    helpful: 'Helpful',
    hexColor: 'Hex color',
    hue: 'Hue',
    increment: 'Increase',
    jumpToLatest: 'Jump to latest',
    model: 'Model',
    moreActions: 'More actions',
    moveColumn: 'Move column',
    moveDown: 'Move down',
    moveUp: 'Move up',
    navigation: 'Navigation',
    next: 'Next',
    nextBranch: 'Next branch',
    nextMonth: 'Next month',
    nextPage: 'Next page',
    nextSlide: 'Next slide',
    noMatches: 'No matches',
    notHelpful: 'Not helpful',
    optional: 'Optional',
    pagination: 'Pagination',
    pinDigit: 'Digit {index} of {length}',
    preview: 'Preview',
    previousBranch: 'Previous branch',
    previousMonth: 'Previous month',
    previousPage: 'Previous page',
    previousSlide: 'Previous slide',
    reasoning: 'Reasoning',
    refresh: 'Refresh',
    regenerate: 'Regenerate',
    reject: 'Reject',
    rejected: 'Rejected',
    removeItem: 'Remove {name}',
    resizeColumn: 'Resize column',
    resizePane: 'Resize pane',
    riskHigh: 'High risk',
    riskLow: 'Low risk',
    riskMedium: 'Medium risk',
    selectAll: 'Select all',
    selectRow: 'Select row',
    send: 'Send',
    showLess: 'Show less',
    showMore: 'Show more',
    skip: 'Skip',
    sortedAscending: 'Sorted ascending',
    sortedDescending: 'Sorted descending',
    sources: 'Sources',
    start: 'Start',
    stateCollapsed: 'Collapsed',
    stateExpanded: 'Expanded',
    stateLoading: 'Loading',
    stateSelected: 'Selected',
    statusError: 'Error',
    statusPending: 'Pending',
    statusRunning: 'Running',
    statusSuccess: 'Success',
    stepCompleted: 'Completed',
    stepProgress: 'Step {index} of {length}',
    stop: 'Stop',
    system: 'System',
    timeField: '{name} time',
    toolInput: 'Input',
    toolOutput: 'Output',
    trend: '{name} trend',
    user: 'User',
    zoom: 'Zoom',
    // keep-sorted end
  );

  // keep-sorted start
  final String approve;
  final String approved;
  final String assistant;
  final String attach;
  final String back;
  final String breadcrumb;
  final String browseFiles;
  final String cancel;
  final String choose;
  final String clear;
  final String close;
  final String collapse;
  final String collapseRow;
  final String colorArea;
  final String columns;
  final String complete;
  final String confirm;
  final String copied;
  final String copy;
  final String createOption;
  final String dateField;
  final String decrement;
  final String dismiss;
  final String done;
  final String dropFiles;
  final String edit;
  final String editCell;
  final String edited;
  final String end;
  final String expand;
  final String expandRow;
  final String filterColumn;
  final String finish;
  final String helpful;
  final String hexColor;
  final String hue;
  final String increment;
  final String jumpToLatest;
  final String model;
  final String moreActions;
  final String moveColumn;
  final String moveDown;
  final String moveUp;
  final String navigation;
  final String next;
  final String nextBranch;
  final String nextMonth;
  final String nextPage;
  final String nextSlide;
  final String noMatches;
  final String notHelpful;
  final String optional;
  final String pagination;
  final String pinDigit;
  final String preview;
  final String previousBranch;
  final String previousMonth;
  final String previousPage;
  final String previousSlide;
  final String reasoning;
  final String refresh;
  final String regenerate;
  final String reject;
  final String rejected;
  final String removeItem;
  final String resizeColumn;
  final String resizePane;
  final String riskHigh;
  final String riskLow;
  final String riskMedium;
  final String selectAll;
  final String selectRow;
  final String send;
  final String showLess;
  final String showMore;
  final String skip;
  final String sortedAscending;
  final String sortedDescending;
  final String sources;
  final String start;
  final String stateCollapsed;
  final String stateExpanded;
  final String stateLoading;
  final String stateSelected;
  final String statusError;
  final String statusPending;
  final String statusRunning;
  final String statusSuccess;
  final String stepCompleted;
  final String stepProgress;
  final String stop;
  final String system;
  final String timeField;
  final String toolInput;
  final String toolOutput;
  final String trend;
  final String user;
  final String zoom;
  // keep-sorted end

  /// Formats [removeItem] for a specific item [name].
  String formatCreateOption(String name) =>
      createOption.replaceAll('{name}', name);

  String formatRemoveItem(String name) => removeItem.replaceAll('{name}', name);

  String formatStepProgress(int index, int length) => stepProgress
      .replaceAll('{index}', '$index')
      .replaceAll('{length}', '$length');

  /// The labels by key, as the contract lists them.
  Map<String, String> toMap() => {
    // keep-sorted start
    'approve': approve,
    'approved': approved,
    'assistant': assistant,
    'attach': attach,
    'back': back,
    'breadcrumb': breadcrumb,
    'browseFiles': browseFiles,
    'cancel': cancel,
    'choose': choose,
    'clear': clear,
    'close': close,
    'collapse': collapse,
    'collapseRow': collapseRow,
    'colorArea': colorArea,
    'columns': columns,
    'complete': complete,
    'confirm': confirm,
    'copied': copied,
    'copy': copy,
    'createOption': createOption,
    'dateField': dateField,
    'decrement': decrement,
    'dismiss': dismiss,
    'done': done,
    'dropFiles': dropFiles,
    'edit': edit,
    'editCell': editCell,
    'edited': edited,
    'end': end,
    'expand': expand,
    'expandRow': expandRow,
    'filterColumn': filterColumn,
    'finish': finish,
    'helpful': helpful,
    'hexColor': hexColor,
    'hue': hue,
    'increment': increment,
    'jumpToLatest': jumpToLatest,
    'model': model,
    'moreActions': moreActions,
    'moveColumn': moveColumn,
    'moveDown': moveDown,
    'moveUp': moveUp,
    'navigation': navigation,
    'next': next,
    'nextBranch': nextBranch,
    'nextMonth': nextMonth,
    'nextPage': nextPage,
    'nextSlide': nextSlide,
    'noMatches': noMatches,
    'notHelpful': notHelpful,
    'optional': optional,
    'pagination': pagination,
    'pinDigit': pinDigit,
    'preview': preview,
    'previousBranch': previousBranch,
    'previousMonth': previousMonth,
    'previousPage': previousPage,
    'previousSlide': previousSlide,
    'reasoning': reasoning,
    'refresh': refresh,
    'regenerate': regenerate,
    'reject': reject,
    'rejected': rejected,
    'removeItem': removeItem,
    'resizeColumn': resizeColumn,
    'resizePane': resizePane,
    'riskHigh': riskHigh,
    'riskLow': riskLow,
    'riskMedium': riskMedium,
    'selectAll': selectAll,
    'selectRow': selectRow,
    'send': send,
    'showLess': showLess,
    'showMore': showMore,
    'skip': skip,
    'sortedAscending': sortedAscending,
    'sortedDescending': sortedDescending,
    'sources': sources,
    'start': start,
    'stateCollapsed': stateCollapsed,
    'stateExpanded': stateExpanded,
    'stateLoading': stateLoading,
    'stateSelected': stateSelected,
    'statusError': statusError,
    'statusPending': statusPending,
    'statusRunning': statusRunning,
    'statusSuccess': statusSuccess,
    'stepCompleted': stepCompleted,
    'stepProgress': stepProgress,
    'stop': stop,
    'system': system,
    'timeField': timeField,
    'toolInput': toolInput,
    'toolOutput': toolOutput,
    'trend': trend,
    'user': user,
    'zoom': zoom,
    // keep-sorted end
  };

  BuiltInLabels copyWith({
    // keep-sorted start
    String? approve,
    String? approved,
    String? assistant,
    String? attach,
    String? back,
    String? breadcrumb,
    String? browseFiles,
    String? cancel,
    String? choose,
    String? clear,
    String? close,
    String? collapse,
    String? collapseRow,
    String? colorArea,
    String? columns,
    String? complete,
    String? confirm,
    String? copied,
    String? copy,
    String? createOption,
    String? dateField,
    String? decrement,
    String? dismiss,
    String? done,
    String? dropFiles,
    String? edit,
    String? editCell,
    String? edited,
    String? end,
    String? expand,
    String? expandRow,
    String? filterColumn,
    String? finish,
    String? helpful,
    String? hexColor,
    String? hue,
    String? increment,
    String? jumpToLatest,
    String? model,
    String? moreActions,
    String? moveColumn,
    String? moveDown,
    String? moveUp,
    String? navigation,
    String? next,
    String? nextBranch,
    String? nextMonth,
    String? nextPage,
    String? nextSlide,
    String? noMatches,
    String? notHelpful,
    String? optional,
    String? pagination,
    String? pinDigit,
    String? preview,
    String? previousBranch,
    String? previousMonth,
    String? previousPage,
    String? previousSlide,
    String? reasoning,
    String? refresh,
    String? regenerate,
    String? reject,
    String? rejected,
    String? removeItem,
    String? resizeColumn,
    String? resizePane,
    String? riskHigh,
    String? riskLow,
    String? riskMedium,
    String? selectAll,
    String? selectRow,
    String? send,
    String? showLess,
    String? showMore,
    String? skip,
    String? sortedAscending,
    String? sortedDescending,
    String? sources,
    String? start,
    String? stateCollapsed,
    String? stateExpanded,
    String? stateLoading,
    String? stateSelected,
    String? statusError,
    String? statusPending,
    String? statusRunning,
    String? statusSuccess,
    String? stepCompleted,
    String? stepProgress,
    String? stop,
    String? system,
    String? timeField,
    String? toolInput,
    String? toolOutput,
    String? trend,
    String? user,
    String? zoom,
    // keep-sorted end
  }) => merge(
    ComponentLabels(
      // keep-sorted start
      approve: approve,
      approved: approved,
      assistant: assistant,
      attach: attach,
      back: back,
      breadcrumb: breadcrumb,
      browseFiles: browseFiles,
      cancel: cancel,
      choose: choose,
      clear: clear,
      close: close,
      collapse: collapse,
      collapseRow: collapseRow,
      colorArea: colorArea,
      columns: columns,
      complete: complete,
      confirm: confirm,
      copied: copied,
      copy: copy,
      createOption: createOption,
      dateField: dateField,
      decrement: decrement,
      dismiss: dismiss,
      done: done,
      dropFiles: dropFiles,
      edit: edit,
      editCell: editCell,
      edited: edited,
      end: end,
      expand: expand,
      expandRow: expandRow,
      filterColumn: filterColumn,
      finish: finish,
      helpful: helpful,
      hexColor: hexColor,
      hue: hue,
      increment: increment,
      jumpToLatest: jumpToLatest,
      model: model,
      moreActions: moreActions,
      moveColumn: moveColumn,
      moveDown: moveDown,
      moveUp: moveUp,
      navigation: navigation,
      next: next,
      nextBranch: nextBranch,
      nextMonth: nextMonth,
      nextPage: nextPage,
      nextSlide: nextSlide,
      noMatches: noMatches,
      notHelpful: notHelpful,
      optional: optional,
      pagination: pagination,
      pinDigit: pinDigit,
      preview: preview,
      previousBranch: previousBranch,
      previousMonth: previousMonth,
      previousPage: previousPage,
      previousSlide: previousSlide,
      reasoning: reasoning,
      refresh: refresh,
      regenerate: regenerate,
      reject: reject,
      rejected: rejected,
      removeItem: removeItem,
      resizeColumn: resizeColumn,
      resizePane: resizePane,
      riskHigh: riskHigh,
      riskLow: riskLow,
      riskMedium: riskMedium,
      selectAll: selectAll,
      selectRow: selectRow,
      send: send,
      showLess: showLess,
      showMore: showMore,
      skip: skip,
      sortedAscending: sortedAscending,
      sortedDescending: sortedDescending,
      sources: sources,
      start: start,
      stateCollapsed: stateCollapsed,
      stateExpanded: stateExpanded,
      stateLoading: stateLoading,
      stateSelected: stateSelected,
      statusError: statusError,
      statusPending: statusPending,
      statusRunning: statusRunning,
      statusSuccess: statusSuccess,
      stepCompleted: stepCompleted,
      stepProgress: stepProgress,
      stop: stop,
      system: system,
      timeField: timeField,
      toolInput: toolInput,
      toolOutput: toolOutput,
      trend: trend,
      user: user,
      zoom: zoom,
      // keep-sorted end
    ),
  );

  /// These labels with every one [inner] gives in place of this one's.
  BuiltInLabels merge(ComponentLabels inner) => BuiltInLabels(
    // keep-sorted start
    approve: inner.approve ?? approve,
    approved: inner.approved ?? approved,
    assistant: inner.assistant ?? assistant,
    attach: inner.attach ?? attach,
    back: inner.back ?? back,
    breadcrumb: inner.breadcrumb ?? breadcrumb,
    browseFiles: inner.browseFiles ?? browseFiles,
    cancel: inner.cancel ?? cancel,
    choose: inner.choose ?? choose,
    clear: inner.clear ?? clear,
    close: inner.close ?? close,
    collapse: inner.collapse ?? collapse,
    collapseRow: inner.collapseRow ?? collapseRow,
    colorArea: inner.colorArea ?? colorArea,
    columns: inner.columns ?? columns,
    complete: inner.complete ?? complete,
    confirm: inner.confirm ?? confirm,
    copied: inner.copied ?? copied,
    copy: inner.copy ?? copy,
    createOption: inner.createOption ?? createOption,
    dateField: inner.dateField ?? dateField,
    decrement: inner.decrement ?? decrement,
    dismiss: inner.dismiss ?? dismiss,
    done: inner.done ?? done,
    dropFiles: inner.dropFiles ?? dropFiles,
    edit: inner.edit ?? edit,
    editCell: inner.editCell ?? editCell,
    edited: inner.edited ?? edited,
    end: inner.end ?? end,
    expand: inner.expand ?? expand,
    expandRow: inner.expandRow ?? expandRow,
    filterColumn: inner.filterColumn ?? filterColumn,
    finish: inner.finish ?? finish,
    helpful: inner.helpful ?? helpful,
    hexColor: inner.hexColor ?? hexColor,
    hue: inner.hue ?? hue,
    increment: inner.increment ?? increment,
    jumpToLatest: inner.jumpToLatest ?? jumpToLatest,
    model: inner.model ?? model,
    moreActions: inner.moreActions ?? moreActions,
    moveColumn: inner.moveColumn ?? moveColumn,
    moveDown: inner.moveDown ?? moveDown,
    moveUp: inner.moveUp ?? moveUp,
    navigation: inner.navigation ?? navigation,
    next: inner.next ?? next,
    nextBranch: inner.nextBranch ?? nextBranch,
    nextMonth: inner.nextMonth ?? nextMonth,
    nextPage: inner.nextPage ?? nextPage,
    nextSlide: inner.nextSlide ?? nextSlide,
    noMatches: inner.noMatches ?? noMatches,
    notHelpful: inner.notHelpful ?? notHelpful,
    optional: inner.optional ?? optional,
    pagination: inner.pagination ?? pagination,
    pinDigit: inner.pinDigit ?? pinDigit,
    preview: inner.preview ?? preview,
    previousBranch: inner.previousBranch ?? previousBranch,
    previousMonth: inner.previousMonth ?? previousMonth,
    previousPage: inner.previousPage ?? previousPage,
    previousSlide: inner.previousSlide ?? previousSlide,
    reasoning: inner.reasoning ?? reasoning,
    refresh: inner.refresh ?? refresh,
    regenerate: inner.regenerate ?? regenerate,
    reject: inner.reject ?? reject,
    rejected: inner.rejected ?? rejected,
    removeItem: inner.removeItem ?? removeItem,
    resizeColumn: inner.resizeColumn ?? resizeColumn,
    resizePane: inner.resizePane ?? resizePane,
    riskHigh: inner.riskHigh ?? riskHigh,
    riskLow: inner.riskLow ?? riskLow,
    riskMedium: inner.riskMedium ?? riskMedium,
    selectAll: inner.selectAll ?? selectAll,
    selectRow: inner.selectRow ?? selectRow,
    send: inner.send ?? send,
    showLess: inner.showLess ?? showLess,
    showMore: inner.showMore ?? showMore,
    skip: inner.skip ?? skip,
    sortedAscending: inner.sortedAscending ?? sortedAscending,
    sortedDescending: inner.sortedDescending ?? sortedDescending,
    sources: inner.sources ?? sources,
    start: inner.start ?? start,
    stateCollapsed: inner.stateCollapsed ?? stateCollapsed,
    stateExpanded: inner.stateExpanded ?? stateExpanded,
    stateLoading: inner.stateLoading ?? stateLoading,
    stateSelected: inner.stateSelected ?? stateSelected,
    statusError: inner.statusError ?? statusError,
    statusPending: inner.statusPending ?? statusPending,
    statusRunning: inner.statusRunning ?? statusRunning,
    statusSuccess: inner.statusSuccess ?? statusSuccess,
    stepCompleted: inner.stepCompleted ?? stepCompleted,
    stepProgress: inner.stepProgress ?? stepProgress,
    stop: inner.stop ?? stop,
    system: inner.system ?? system,
    timeField: inner.timeField ?? timeField,
    toolInput: inner.toolInput ?? toolInput,
    toolOutput: inner.toolOutput ?? toolOutput,
    trend: inner.trend ?? trend,
    user: inner.user ?? user,
    zoom: inner.zoom ?? zoom,
    // keep-sorted end
  );

  /// The labels in effect, every one of them given.
  factory BuiltInLabels.fromPreset(LabelPreset preset) => BuiltInLabels(
    // keep-sorted start
    approve: preset.approve,
    approved: preset.approved,
    assistant: preset.assistant,
    attach: preset.attach,
    back: preset.back,
    breadcrumb: preset.breadcrumb,
    browseFiles: preset.browseFiles,
    cancel: preset.cancel,
    choose: preset.choose,
    clear: preset.clear,
    close: preset.close,
    collapse: preset.collapse,
    collapseRow: preset.collapseRow,
    colorArea: preset.colorArea,
    columns: preset.columns,
    complete: preset.complete,
    confirm: preset.confirm,
    copied: preset.copied,
    copy: preset.copy,
    createOption: preset.createOption,
    dateField: preset.dateField,
    decrement: preset.decrement,
    dismiss: preset.dismiss,
    done: preset.done,
    dropFiles: preset.dropFiles,
    edit: preset.edit,
    editCell: preset.editCell,
    edited: preset.edited,
    end: preset.end,
    expand: preset.expand,
    expandRow: preset.expandRow,
    filterColumn: preset.filterColumn,
    finish: preset.finish,
    helpful: preset.helpful,
    hexColor: preset.hexColor,
    hue: preset.hue,
    increment: preset.increment,
    jumpToLatest: preset.jumpToLatest,
    model: preset.model,
    moreActions: preset.moreActions,
    moveColumn: preset.moveColumn,
    moveDown: preset.moveDown,
    moveUp: preset.moveUp,
    navigation: preset.navigation,
    next: preset.next,
    nextBranch: preset.nextBranch,
    nextMonth: preset.nextMonth,
    nextPage: preset.nextPage,
    nextSlide: preset.nextSlide,
    noMatches: preset.noMatches,
    notHelpful: preset.notHelpful,
    optional: preset.optional,
    pagination: preset.pagination,
    pinDigit: preset.pinDigit,
    preview: preset.preview,
    previousBranch: preset.previousBranch,
    previousMonth: preset.previousMonth,
    previousPage: preset.previousPage,
    previousSlide: preset.previousSlide,
    reasoning: preset.reasoning,
    refresh: preset.refresh,
    regenerate: preset.regenerate,
    reject: preset.reject,
    rejected: preset.rejected,
    removeItem: preset.removeItem,
    resizeColumn: preset.resizeColumn,
    resizePane: preset.resizePane,
    riskHigh: preset.riskHigh,
    riskLow: preset.riskLow,
    riskMedium: preset.riskMedium,
    selectAll: preset.selectAll,
    selectRow: preset.selectRow,
    send: preset.send,
    showLess: preset.showLess,
    showMore: preset.showMore,
    skip: preset.skip,
    sortedAscending: preset.sortedAscending,
    sortedDescending: preset.sortedDescending,
    sources: preset.sources,
    start: preset.start,
    stateCollapsed: preset.stateCollapsed,
    stateExpanded: preset.stateExpanded,
    stateLoading: preset.stateLoading,
    stateSelected: preset.stateSelected,
    statusError: preset.statusError,
    statusPending: preset.statusPending,
    statusRunning: preset.statusRunning,
    statusSuccess: preset.statusSuccess,
    stepCompleted: preset.stepCompleted,
    stepProgress: preset.stepProgress,
    stop: preset.stop,
    system: preset.system,
    timeField: preset.timeField,
    toolInput: preset.toolInput,
    toolOutput: preset.toolOutput,
    trend: preset.trend,
    user: preset.user,
    zoom: preset.zoom,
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

/// Hands labels already merged to a route drawn outside the widgets they were given in, as the
/// library's overlays and an app's copy of one (`xds eject`) do. An app sets its own with
/// [Labels].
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
