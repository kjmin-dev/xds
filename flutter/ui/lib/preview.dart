import 'acme_ui.dart';
import 'src/preview/glass_preview.dart';
import 'src/preview/specimen.dart';

/// Section keys and one-based indices match the React Native preview.
const previewSections = <(String, String, List<String>)>[
  ('colors', 'Colors', []),
  ('checkbox-group', 'CheckboxGroup', ['CheckboxGroup']),
  ('number-field', 'NumberField', ['NumberField']),
  ('pin-input', 'PinInput', ['PinInput']),
  ('steps', 'Steps', ['Steps']),
  ('text', 'Typography', ['Text', 'Link']),
  ('sizes', 'Space, radius, size', []),
  ('icons', 'Icons', ['Icon']),
  (
    'buttons',
    'Buttons',
    ['Button', 'IconButton', 'ButtonGroup', 'SplitButton', 'Spinner'],
  ),
  (
    'fields',
    'Text fields',
    ['TextField', 'SearchField', 'InputGroup', 'FileUpload'],
  ),
  ('selection', 'Selection', ['Switch', 'Checkbox', 'RadioGroup']),
  (
    'controls',
    'Controls',
    [
      'SegmentedControl',
      'ToggleGroup',
      'Slider',
      'ProgressBar',
      'Meter',
      'Rating',
      'ColorPicker',
      'Carousel',
      'ProgressRing',
      'Select',
      'Combobox',
      'Calendar',
      'DatePicker',
      'DateRangePicker',
      'TimePicker',
    ],
  ),
  ('chips', 'Chips', ['Chip', 'ChipBar']),
  ('tabs', 'Tabs', ['Tabs']),
  ('badges', 'Badges', ['Badge', 'CountBadge', 'StatusDot']),
  ('banners', 'Banners', ['Banner']),
  ('card', 'Card', ['Card', 'StatCard', 'Sparkline', 'Divider']),
  ('media', 'Media', ['Thumbnail', 'MediaCard']),
  (
    'list',
    'List',
    [
      'Table',
      'SectionHeader',
      'DescriptionList',
      'Timeline',
      'Avatar',
      'AvatarStack',
      'ListRow',
    ],
  ),
  (
    'navigation',
    'Navigation',
    [
      'TopBar',
      'TabBar',
      'NavigationRail',
      'Sidebar',
      'Breadcrumb',
      'Pagination',
      'BottomSheet',
    ],
  ),
  ('menu', 'Menu', ['Menu', 'Popover']),
  ('dialog', 'Dialog', ['Dialog']),
  ('toast', 'Toast', ['Toast', 'ToastQueue']),
  ('skeleton', 'Skeleton', ['Skeleton']),
  ('empty', 'Empty state', ['EmptyState']),
  ('accordion', 'Accordion', ['Accordion']),
  (
    'extended',
    'Extended Components',
    [
      'AlertDialog',
      'Collapsible',
      'CopyButton',
      'CodeBlock',
      'DateTimePicker',
      'FormField',
      'Fieldset',
      'TagInput',
    ],
  ),
  (
    'ai',
    'AI and agents',
    [
      'Conversation',
      'Message',
      'PromptInput',
      'Reasoning',
      'ToolCall',
      'AgentApproval',
      'Sources',
      'DiffView',
    ],
  ),
  ('charts', 'Charts', ['Chart', 'BarList', 'Tracker']),
  (
    'layout',
    'Layout and touch',
    [
      'AppShell',
      'FormWizard',
      'Stack',
      'AspectRatio',
      'Spoiler',
      'NativeSelect',
      'Fab',
      'Lightbox',
      'Tour',
      'SwipeableRow',
      'WheelPicker',
      'PullToRefresh',
      'SortableList',
    ],
  ),
  ('glass', 'Glass', []),
];

const previewOverlays = <String, String>{
  'sheet': 'BottomSheet',
  'menu': 'Menu',
  'popover': 'Popover',
  'select': 'Select',
  'datepicker': 'DatePicker',
  'daterange': 'DateRangePicker',
  'dialog': 'Dialog',
  'drawer': 'AppShell',
  'lightbox': 'Lightbox',
  'tour': 'Tour',
  'toast': 'Toast',
};

class DesignPreview extends StatelessWidget {
  const DesignPreview({
    super.key,
    required this.location,
    required this.onBack,
    required this.onToggleTheme,
    this.scrolls = true,
  });

  /// Off-screen renderers lay out the complete catalog as a single page.
  final bool scrolls;
  final Uri location;
  final VoidCallback onBack, onToggleTheme;

  @override
  Widget build(BuildContext context) {
    final params = location.queryParameters;
    final open = previewOverlays.entries
        .where((e) => params[e.key] == '1')
        .firstOrNull
        ?.value;
    final first = () {
      final key = params['section'];
      if (key != null) {
        final index = previewSections.indexWhere(
          (section) => section.$1 == key,
        );
        if (index >= 0) return index;
      }
      final start = int.tryParse(params['from'] ?? '');
      if (start != null) {
        return (start - 1).clamp(0, previewSections.length - 1);
      }
      if (open != null) {
        return previewSections.indexWhere((s) => s.$3.contains(open));
      }
      return 0;
    }();
    final theme = AcmeTheme.of(context);
    final onlyGlass = first == previewSections.length - 1;
    Widget section(BuildContext context, int index) {
      final (key, title, components) = previewSections[first + index];
      return Padding(
        padding: EdgeInsets.only(bottom: theme.space.s8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: theme.space.s3,
          children: [
            Text(title, variant: TextVariant.title, heading: true, level: 2),
            if (key == 'colors') const _Colors(),
            if (key == 'sizes') const _Sizes(),
            if (key == 'icons')
              Wrap(
                spacing: theme.space.s3,
                runSpacing: theme.space.s3,
                children: [
                  for (final icon in IconName.values)
                    Icon(icon, label: icon.name),
                ],
              ),
            for (final name in components)
              ComponentSpecimen(
                name,
                key: ValueKey(name),
                initiallyOpen: name == open,
              ),
            if (key == 'glass')
              const SizedBox(height: 440, child: GlassPreview()),
          ],
        ),
      );
    }

    Widget body = onlyGlass
        ? GlassPreview(
            tier: params['glass'],
            autoscroll: params.containsKey('autoscroll'),
            sheet: params['sheet'] == '1',
          )
        : !scrolls
        ? Padding(
            padding: EdgeInsets.all(theme.space.s4),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (var i = 0; i < previewSections.length - first; i++)
                  section(context, i),
              ],
            ),
          )
        : ListView.builder(
            padding: EdgeInsets.all(theme.space.s4),
            itemCount: previewSections.length - first,
            itemBuilder: section,
          );
    Widget root = ColoredBox(
      color: theme.colors.backgroundBase,
      child: SafeArea(
        child: Column(
          mainAxisSize: scrolls ? MainAxisSize.max : MainAxisSize.min,
          children: [
            TopBar(
              title: 'Design system',
              onBack: onBack,
              trailing: IconButton(
                label: theme.brightness == Brightness.dark
                    ? 'Switch to light'
                    : 'Switch to dark',
                icon: IconName.sunMoon,
                variant: ButtonVariant.ghost,
                onPressed: onToggleTheme,
              ),
            ),
            if (scrolls) Expanded(child: body) else body,
          ],
        ),
      ),
    );
    final locale = params['locale'];
    final dirParam = params['dir'];
    final explicitDir = dirParam == 'rtl'
        ? TextDirection.rtl
        : dirParam == 'ltr'
        ? TextDirection.ltr
        : null;
    if (locale != null && locale.isNotEmpty) {
      root = Labels(
        locale: locale,
        applyDirection: explicitDir == null,
        child: root,
      );
    }
    if (explicitDir != null) {
      root = Directionality(textDirection: explicitDir, child: root);
    }
    return root;
  }
}

class _Colors extends StatelessWidget {
  const _Colors();
  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    const groups = {
      'background',
      'text',
      'border',
      'accent',
      'control',
      'danger',
      'status',
      'overlay',
      'glass',
    };
    return Wrap(
      spacing: theme.space.s3,
      runSpacing: theme.space.s3,
      children: [
        for (final (name, color) in theme.colors.entries)
          if (groups.contains(name.split('-').first))
            SizedBox(
              width: theme.sizes.avatarXl * 2,
              child: Row(
                spacing: theme.space.s2,
                children: [
                  Container(
                    width: theme.space.s6,
                    height: theme.space.s6,
                    decoration: BoxDecoration(
                      color: color,
                      borderRadius: BorderRadius.circular(theme.radius.sm),
                      border: Border.all(color: theme.colors.borderDefault),
                    ),
                  ),
                  Expanded(child: Text(name, variant: TextVariant.footnote)),
                ],
              ),
            ),
      ],
    );
  }
}

class _Sizes extends StatelessWidget {
  const _Sizes();
  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: theme.space.s3,
      children: [
        Wrap(
          spacing: theme.space.s2,
          runSpacing: theme.space.s2,
          children: [
            for (final size in [
              theme.space.s1,
              theme.space.s2,
              theme.space.s3,
              theme.space.s4,
              theme.space.s6,
              theme.space.s8,
              theme.space.s12,
            ])
              Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  SizedBox(
                    width: size,
                    height: theme.space.s4,
                    child: ColoredBox(color: theme.colors.accentDefault),
                  ),
                  Text('${size.toInt()}', variant: TextVariant.footnote),
                ],
              ),
          ],
        ),
        Wrap(
          spacing: theme.space.s2,
          children: [
            for (final radius in [
              theme.radius.sm,
              theme.radius.md,
              theme.radius.lg,
              theme.radius.xl,
              theme.radius.full,
            ])
              Container(
                width: theme.space.s10,
                height: theme.space.s10,
                decoration: BoxDecoration(
                  color: theme.colors.accentSubtle,
                  borderRadius: BorderRadius.circular(radius),
                ),
              ),
          ],
        ),
        Text(
          'Controls ${theme.sizes.controlSm.toInt()} / ${theme.sizes.controlMd.toInt()} / ${theme.sizes.controlLg.toInt()}',
          variant: TextVariant.detail,
        ),
      ],
    );
  }
}
