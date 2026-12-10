// The xds components registered under the names of the catalogs. Each implementation takes the
// props A2UI has resolved (values read from the data model, actions as functions, children as
// IDs) and hands them to the @acme/ui component of the same name, which draws it as anywhere
// else in the app: in the app's theme and modes, and with the app's Defaults for what the agent
// leaves out.
//
// The props are typed from the generated catalogs, so the type checker holds each catalog to
// the React library: an enumeration with a value the component does not take, or a prop of the
// wrong type, does not compile.

import { createComponentImplementation, type ReactComponentImplementation } from "@a2ui/react";
import { type ComponentApi, sanitizeMediaUrl } from "@a2ui/web_core";
import { type IconGlyph } from "@acme/tokens";
import { icons } from "@acme/tokens/icons-all";
import {
  Accordion,
  AlertDialog,
  Avatar,
  AvatarStack,
  Badge,
  type BadgeToneStyle,
  Banner,
  type BannerToneStyle,
  Button,
  type ButtonVariantStyle,
  type TextVariantStyle,
  Card,
  type CardVariantStyle,
  Checkbox,
  CheckboxGroup,
  CodeBlock,
  Collapsible,
  CommandPalette,
  CopyButton,
  DateTimePicker,
  Fieldset,
  FormField,
  NumberField,
  PinInput,
  Steps,
  TagInput,
  Drawer,
  Combobox,
  Chip,
  type ChipVariantStyle,
  ChipBar,
  CountBadge,
  DatePicker,
  DateRangePicker,
  Dialog,
  Divider,
  EmptyState,
  Icon,
  IconButton,
  Link,
  ListRow,
  MediaCard,
  Menu,
  Pagination,
  HoverCard,
  type TreeNode,
  TreeView,
  Kbd,
  Popover,
  ProgressBar,
  ColorPicker,
  Carousel,
  Rating,
  ProgressRing,
  RadioGroup,
  SearchField,
  SectionHeader,
  SegmentedControl,
  Select,
  Slider,
  Spinner,
  Switch,
  Table,
  Tabs,
  Text,
  TextField,
  Thumbnail,
  TimePicker,
  ToggleGroup,
  Tooltip,
  type TooltipVariantStyle,
} from "@acme/ui";
import { Fragment, type ReactNode } from "react";
import type {
  CatalogIcon,
  CatalogTreeNode,
  ChildList,
  CoreComponent,
  PointerComponent,
  ResolvedProps,
} from "./generated/catalogs.ts";

const glyph = (name: CatalogIcon | undefined): IconGlyph | undefined =>
  name === undefined ? undefined : icons[name];

function mapTreeNodes(nodes: readonly CatalogTreeNode[]): TreeNode[] {
  return nodes.map((node) => ({
    ...node,
    icon: glyph(node.icon),
    children: node.children ? mapTreeNodes(node.children) : undefined,
  }));
}

type BuildChild = (id: string, basePath?: string) => ReactNode;

type View<Name extends keyof ResolvedProps> = (args: {
  props: ResolvedProps[Name];
  buildChild: BuildChild;
}) => ReactNode;

/** The views of a catalog's components, one for each: a missing one does not compile. */
export type Views<Name extends keyof ResolvedProps> = { [Key in Name]: View<Key> };

/** A child slot: the component the agent named, or nothing. */
const child = (buildChild: BuildChild, id: string | undefined) =>
  id === undefined ? undefined : buildChild(id);

/**
 * A list of children: the components the agent named, or one for each item of a list in the data
 * model, each reading that item.
 */
function children(buildChild: BuildChild, list: ChildList | undefined): ReactNode {
  if (!list || list.length === 0) return undefined;
  return list.map((entry) =>
    typeof entry === "string" ? (
      <Fragment key={entry}>{buildChild(entry)}</Fragment>
    ) : (
      <Fragment key={`${entry.id} ${entry.basePath}`}>
        {buildChild(entry.id, entry.basePath)}
      </Fragment>
    ),
  );
}

/** An action, called the way a component calls its handler. */
const send = (action: (() => Promise<void>) | undefined) =>
  action === undefined ? undefined : () => void action();

/**
 * An address the agent gave a link, if it has a scheme that A2UI's own `openUrl` opens. Any
 * other is dropped, and the link only sends its action: a `javascript:` address would run in the
 * app's page.
 */
const linkHref = (value: string | undefined) => {
  if (value === undefined) return undefined;
  try {
    const url = new URL(value, location.href);
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
};

/** A valid calendar day: rejects malformed strings and impossible dates like 2026-02-30. */
/** A time an agent wrote as HH:MM, or none for anything else. */
const time = (value: string | undefined) =>
  value !== undefined && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : undefined;

const day = (value: string | undefined) => {
  if (value === undefined) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const d = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, d));
  return check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === d
    ? value
    : undefined;
};

/**
 * The message a field shows: what a failing check says, which comes from the person's input,
 * before the agent's own error.
 */
const fieldError = (props: { error?: string; validationErrors?: readonly string[] }) =>
  props.validationErrors?.[0] ?? props.error;

/** A button is disabled while one of its checks fails, as A2UI's own Button is. */
const blocked = (props: { disabled?: boolean; isValid?: boolean }) =>
  props.disabled === true || props.isValid === false;

/**
 * A toggle that a person flips: when the agent bound `selected`, a press writes the other state
 * before the action is sent, so the action's context reads the new one.
 */
const toggle =
  (props: {
    selected?: boolean;
    setSelected: (value: boolean) => void;
    onPress?: () => Promise<void>;
  }) =>
  () => {
    if (props.selected !== undefined) props.setSelected(!props.selected);
    void props.onPress?.();
  };

export function createCoreViews(
  resolveButtonVariant: (name: string | undefined) => ButtonVariantStyle | undefined = (name) =>
    name as ButtonVariantStyle | undefined,
  resolveBadgeTone: (name: string | undefined) => BadgeToneStyle | undefined = (name) =>
    name as BadgeToneStyle | undefined,
  resolveBannerTone: (name: string | undefined) => BannerToneStyle | undefined = (name) =>
    name as BannerToneStyle | undefined,
  resolveTextVariant: (name: string | undefined) => TextVariantStyle | undefined = (name) =>
    name as TextVariantStyle | undefined,
  resolveCardVariant: (name: string | undefined) => CardVariantStyle | undefined = (name) =>
    name as CardVariantStyle | undefined,
  resolveChipVariant: (name: string | undefined) => ChipVariantStyle | undefined = (name) =>
    name as ChipVariantStyle | undefined,
): Views<CoreComponent> {
  return {
    ...CORE_VIEWS,
    Badge: ({ props }) => (
      <Badge tone={resolveBadgeTone(props.tone)} dot={props.dot} icon={glyph(props.icon)}>
        {props.label}
      </Badge>
    ),
    Banner: ({ props }) => (
      <Banner
        tone={resolveBannerTone(props.tone)}
        title={props.title}
        action={
          props.action && {
            label: props.action.label ?? "",
            onPress: () => void props.action?.onPress?.(),
          }
        }
        onDismiss={props.onDismiss ? () => void props.onDismiss?.() : undefined}
        dismissLabel={props.dismissLabel}
      >
        {props.message}
      </Banner>
    ),
    Button: ({ props }) => (
      <Button
        variant={resolveButtonVariant(props.variant)}
        size={props.size}
        iconStart={glyph(props.iconStart)}
        iconEnd={glyph(props.iconEnd)}
        disabled={blocked(props)}
        loading={props.loading}
        fullWidth={props.fullWidth}
        selected={props.selected}
        onPress={toggle(props)}
      >
        {props.label}
      </Button>
    ),
    Card: ({ props, buildChild }) => (
      <Card
        title={props.title}
        description={props.description}
        actions={children(buildChild, props.actions)}
        media={child(buildChild, props.media)}
        onPress={send(props.onPress)}
        flush={props.flush}
        selected={props.selected}
        variant={resolveCardVariant(props.variant)}
      >
        {children(buildChild, props.children)}
      </Card>
    ),
    Chip: ({ props }) => (
      <Chip
        label={props.label ?? ""}
        iconStart={glyph(props.iconStart)}
        selected={props.selected}
        disabled={props.disabled}
        variant={resolveChipVariant(props.variant)}
        onPress={toggle(props)}
      />
    ),
    IconButton: ({ props }) =>
      props.icon === undefined ? null : (
        <IconButton
          icon={icons[props.icon]}
          label={props.label ?? ""}
          variant={resolveButtonVariant(props.variant)}
          size={props.size}
          selected={props.selected}
          disabled={blocked(props)}
          loading={props.loading}
          onPress={toggle(props)}
        />
      ),
    Text: ({ props }) => (
      <Text variant={resolveTextVariant(props.variant)} tone={props.tone}>
        {props.text}
      </Text>
    ),
  };
}

export const CORE_VIEWS: Views<CoreComponent> = {
  CheckboxGroup: ({ props }) => (
    <CheckboxGroup
      label={props.label ?? ""}
      options={(props.options ?? []).map((item) => ({
        value: item.value ?? "",
        label: item.label ?? "",
        description: item.description,
        disabled: item.disabled,
      }))}
      values={props.values ?? []}
      onValuesChange={props.setValues}
      description={props.description}
      error={fieldError(props)}
      disabled={props.disabled}
    />
  ),
  NumberField: ({ props }) => (
    <NumberField
      label={props.label ?? ""}
      value={props.value ?? null}
      onChange={props.setValue}
      min={props.min}
      max={props.max}
      step={props.step}
      locale={props.locale}
      description={props.description}
      error={fieldError(props)}
      disabled={props.disabled}
    />
  ),
  PinInput: ({ props }) => (
    <PinInput
      label={props.label ?? ""}
      value={props.value ?? ""}
      onChange={props.setValue}
      length={props.length}
      type={props.type}
      mask={props.mask}
      otp={props.otp}
      description={props.description}
      error={fieldError(props)}
      disabled={props.disabled}
    />
  ),
  Steps: ({ props }) => (
    <Steps
      label={props.label ?? ""}
      steps={(props.steps ?? []).map((item) => ({
        value: item.value ?? "",
        label: item.label ?? "",
        description: item.description,
        completed: item.completed,
        disabled: item.disabled,
        error: item.error,
      }))}
      value={props.value ?? null}
      onChange={props.setValue}
      layout={props.layout}
      completedLabel={props.completedLabel}
    />
  ),
  Button: ({ props }) => (
    <Button
      variant={props.variant}
      size={props.size}
      iconStart={glyph(props.iconStart)}
      iconEnd={glyph(props.iconEnd)}
      disabled={blocked(props)}
      loading={props.loading}
      fullWidth={props.fullWidth}
      selected={props.selected}
      onPress={toggle(props)}
    >
      {props.label}
    </Button>
  ),
  TextField: ({ props, buildChild }) => (
    <TextField
      label={props.label ?? ""}
      value={props.value ?? ""}
      onChange={props.setValue}
      description={props.description}
      error={fieldError(props)}
      placeholder={props.placeholder}
      leading={child(buildChild, props.leading)}
      trailing={child(buildChild, props.trailing)}
      rows={props.rows}
      maxLength={props.maxLength}
      disabled={props.disabled}
      multiline={props.multiline}
      readOnly={props.readOnly}
      secure={props.secure}
    />
  ),
  Text: ({ props }) => (
    <Text variant={props.variant} tone={props.tone}>
      {props.text}
    </Text>
  ),
  Badge: ({ props }) => (
    <Badge tone={props.tone} dot={props.dot} icon={glyph(props.icon)}>
      {props.label}
    </Badge>
  ),
  CountBadge: ({ props, buildChild }) => (
    <CountBadge count={props.count ?? 0} max={props.max} label={props.label}>
      {child(buildChild, props.children)}
    </CountBadge>
  ),
  Banner: ({ props }) => (
    <Banner
      tone={props.tone}
      title={props.title}
      action={
        props.action && {
          label: props.action.label ?? "",
          onPress: () => void props.action?.onPress?.(),
        }
      }
      onDismiss={send(props.onDismiss)}
      dismissLabel={props.dismissLabel}
    >
      {props.message}
    </Banner>
  ),
  Card: ({ props, buildChild }) => (
    <Card
      title={props.title}
      description={props.description}
      actions={children(buildChild, props.actions)}
      media={child(buildChild, props.media)}
      onPress={send(props.onPress)}
      flush={props.flush}
      selected={props.selected}
      variant={props.variant}
    >
      {children(buildChild, props.children)}
    </Card>
  ),
  Divider: () => <Divider />,
  Spinner: ({ props }) => <Spinner size={props.size} label={props.label} />,
  Switch: ({ props }) => (
    <Switch
      label={props.label}
      checked={props.checked ?? false}
      onChange={props.setChecked}
      disabled={props.disabled}
    />
  ),
  Checkbox: ({ props }) => (
    <Checkbox
      label={props.label}
      checked={props.checked ?? false}
      indeterminate={props.indeterminate}
      onChange={props.setChecked}
      disabled={props.disabled}
    />
  ),
  SegmentedControl: ({ props }) => (
    <SegmentedControl
      options={(props.options ?? []).map((option) => ({
        value: option.value ?? "",
        label: option.label ?? "",
      }))}
      value={props.value ?? ""}
      onChange={props.setValue}
      aria-label={props.label ?? ""}
      fullWidth={props.fullWidth}
    />
  ),
  Avatar: ({ props }) => (
    <Avatar name={props.name ?? ""} src={sanitizeMediaUrl(props.src)} size={props.size} />
  ),
  AvatarStack: ({ props }) => (
    <AvatarStack
      people={(props.people ?? []).map((person) => ({
        name: person.name ?? "",
        src: sanitizeMediaUrl(person.src),
      }))}
      max={props.max}
      label={props.label}
      size={props.size}
    />
  ),
  ProgressBar: ({ props }) => <ProgressBar value={props.value ?? 0} label={props.label ?? ""} />,
  Rating: ({ props }) => (
    <Rating
      label={props.label ?? ""}
      value={props.value ?? 0}
      size={props.size}
      allowHalf={props.allowHalf}
      disabled={props.disabled}
      readOnly={props.readOnly}
      max={props.max}
      onChange={props.setValue}
    />
  ),
  ColorPicker: ({ props }) => (
    <ColorPicker
      label={props.label ?? ""}
      value={props.value}
      swatches={props.swatches}
      description={props.description}
      error={fieldError(props)}
      disabled={props.disabled}
      onChange={props.setValue}
    />
  ),
  Carousel: ({ props, buildChild }) => (
    <Carousel
      label={props.label ?? ""}
      index={props.index ?? 0}
      onIndexChange={props.setIndex}
      loop={props.loop}
      showControls={props.showControls}
      showIndicators={props.showIndicators}
      items={(props.items ?? []).map((item, i) => ({
        id: item.id ?? String(i),
        label: item.label ?? String(i + 1),
        content: child(buildChild, item.content),
      }))}
    />
  ),
  ProgressRing: ({ props }) => (
    <ProgressRing
      value={props.value ?? 0}
      label={props.label ?? ""}
      size={props.size}
      showValue={props.showValue}
    />
  ),
  ToggleGroup: ({ props }) => (
    <ToggleGroup
      label={props.label ?? ""}
      options={(props.options ?? []).map((option) => ({
        value: option.value ?? "",
        label: option.label ?? "",
        icon: glyph(option.icon),
        iconOnly: option.iconOnly,
        disabled: option.disabled,
      }))}
      values={props.values ?? []}
      onValuesChange={props.setValues}
      multiple={props.multiple}
      size={props.size}
      disabled={props.disabled}
    />
  ),
  Icon: ({ props }) =>
    props.name === undefined ? null : (
      <Icon icon={icons[props.name]} label={props.label} size={props.size} filled={props.filled} />
    ),
  ListRow: ({ props, buildChild }) => (
    <ListRow
      title={props.title ?? ""}
      description={props.description}
      leading={child(buildChild, props.leading)}
      trailing={child(buildChild, props.trailing)}
      onPress={send(props.onPress)}
      chevron={props.chevron}
      disabled={props.disabled}
      selected={props.selected}
      compact={props.compact}
    />
  ),
  IconButton: ({ props }) =>
    props.icon === undefined ? null : (
      <IconButton
        icon={icons[props.icon]}
        label={props.label ?? ""}
        variant={props.variant}
        size={props.size}
        selected={props.selected}
        disabled={blocked(props)}
        loading={props.loading}
        onPress={toggle(props)}
      />
    ),
  Chip: ({ props }) => (
    <Chip
      label={props.label ?? ""}
      iconStart={glyph(props.iconStart)}
      selected={props.selected}
      disabled={props.disabled}
      variant={props.variant}
      onPress={toggle(props)}
    />
  ),
  Link: ({ props }) => (
    <Link
      href={linkHref(props.href)}
      external={props.external}
      disabled={props.disabled}
      onPress={send(props.onPress)}
    >
      {props.label}
    </Link>
  ),
  ChipBar: ({ props, buildChild }) => (
    <ChipBar label={props.label ?? ""}>{children(buildChild, props.children)}</ChipBar>
  ),
  Tabs: ({ props }) => (
    <Tabs
      items={(props.items ?? []).map((item) => ({
        value: item.value ?? "",
        label: item.label ?? "",
        icon: glyph(item.icon),
      }))}
      value={props.value ?? ""}
      onChange={props.setValue}
      label={props.label ?? ""}
      fullWidth={props.fullWidth}
    />
  ),
  // The agent sorts the rows, so the headers show its sort and ask for none: the web's
  // aria-sort says the order, and `ascendingLabel` and `descendingLabel` are for the platforms
  // that have no such property.
  Table: ({ props }) => (
    <Table
      label={props.label ?? ""}
      columns={(props.columns ?? []).map((column, index) => ({
        key: column.key ?? String(index),
        label: column.label ?? "",
        align: column.align,
      }))}
      rows={(props.rows ?? []).map((row, index) => ({
        id: row.id ?? String(index),
        cells: row.cells ?? [],
      }))}
      sort={
        props.sort?.column && props.sort.direction
          ? { column: props.sort.column, direction: props.sort.direction }
          : undefined
      }
      empty={props.empty}
      stickyHeader={props.stickyHeader}
      stickyFirstColumn={props.stickyFirstColumn}
      resizableColumns={props.resizableColumns}
      resizeColumnLabel={props.resizeColumnLabel}
      selectable={props.selectable}
      selectedRows={props.selectedRows}
      selectAllLabel={props.selectAllLabel}
      selectRowLabel={props.selectRowLabel}
      page={props.page}
      pageSize={props.pageSize}
      totalRows={props.totalRows}
    />
  ),
  Pagination: ({ props }) => (
    <Pagination
      count={props.count ?? 1}
      value={props.value ?? 1}
      onChange={props.setValue}
      label={props.label}
      previousLabel={props.previousLabel}
      nextLabel={props.nextLabel}
    />
  ),
  Menu: ({ props, buildChild }) => (
    <Menu
      trigger={child(buildChild, props.trigger)}
      label={props.label ?? ""}
      align={props.align}
      triggerMode={props.triggerMode}
      items={(props.items ?? []).map((item) =>
        item.separator
          ? "separator"
          : {
              label: item.label ?? "",
              icon: glyph(item.icon),
              onSelect: () => void item.onSelect?.(),
              shortcut: item.shortcut,
              danger: item.danger,
              disabled: item.disabled,
              selected: item.selected,
            },
      )}
    />
  ),
  Popover: ({ props, buildChild }) => (
    <Popover
      open={props.open ?? false}
      onOpenChange={props.setOpen}
      title={props.title ?? ""}
      trigger={child(buildChild, props.trigger)}
      placement={props.placement}
      closeLabel={props.closeLabel}
    >
      {children(buildChild, props.children)}
    </Popover>
  ),
  Dialog: ({ props, buildChild }) => (
    <Dialog
      open={props.open ?? false}
      title={props.title ?? ""}
      description={props.description}
      dismissible={props.dismissible}
      actions={children(buildChild, props.actions)}
      onClose={() => {
        props.setOpen(false);
        void props.onClose?.();
      }}
    >
      {children(buildChild, props.children)}
    </Dialog>
  ),
  SearchField: ({ props }) => (
    <SearchField
      label={props.label ?? ""}
      value={props.value ?? ""}
      onChange={props.setValue}
      onSubmit={send(props.onSubmit)}
      placeholder={props.placeholder}
      clearLabel={props.clearLabel}
      disabled={props.disabled}
      readOnly={props.readOnly}
    />
  ),
  RadioGroup: ({ props }) => (
    <RadioGroup
      label={props.label ?? ""}
      options={(props.options ?? []).map((option) => ({
        value: option.value ?? "",
        label: option.label ?? "",
        description: option.description,
      }))}
      value={props.value}
      onChange={props.setValue}
      error={fieldError(props)}
      disabled={props.disabled}
    />
  ),
  Select: ({ props }) => (
    <Select
      label={props.label ?? ""}
      options={(props.options ?? []).map((option) => ({
        value: option.value ?? "",
        label: option.label ?? "",
        description: option.description,
      }))}
      value={props.value}
      onChange={props.setValue}
      multiple={props.multiple}
      values={props.values}
      onValuesChange={props.setValues}
      placeholder={props.placeholder}
      description={props.description}
      error={fieldError(props)}
      disabled={props.disabled}
    />
  ),
  Combobox: ({ props }) => (
    <Combobox
      label={props.label ?? ""}
      options={(props.options ?? []).map((option) => ({
        value: option.value ?? "",
        label: option.label ?? "",
        description: option.description,
      }))}
      value={props.value}
      onChange={props.setValue}
      multiple={props.multiple}
      values={props.values}
      onValuesChange={props.setValues}
      placeholder={props.placeholder}
      description={props.description}
      error={fieldError(props)}
      emptyLabel={props.emptyLabel}
      disabled={props.disabled}
    />
  ),
  DatePicker: ({ props }) => (
    <DatePicker
      label={props.label ?? ""}
      value={day(props.value)}
      onChange={props.setValue}
      min={day(props.min)}
      max={day(props.max)}
      placeholder={props.placeholder}
      description={props.description}
      error={fieldError(props)}
      previousLabel={props.previousLabel}
      nextLabel={props.nextLabel}
      disabled={props.disabled}
    />
  ),
  TimePicker: ({ props }) => (
    <TimePicker
      label={props.label ?? ""}
      value={time(props.value)}
      onChange={props.setValue}
      min={time(props.min)}
      max={time(props.max)}
      step={props.step}
      placeholder={props.placeholder}
      description={props.description}
      error={fieldError(props)}
      disabled={props.disabled}
    />
  ),
  DateRangePicker: ({ props }) => {
    const start = day(props.value?.start);
    const end = day(props.value?.end);
    return (
      <DateRangePicker
        label={props.label ?? ""}
        value={start && end && start <= end ? { start, end } : undefined}
        onChange={props.setValue}
        min={day(props.min)}
        max={day(props.max)}
        minLength={props.minLength}
        maxLength={props.maxLength}
        placeholder={props.placeholder}
        description={props.description}
        error={fieldError(props)}
        startLabel={props.startLabel}
        endLabel={props.endLabel}
        previousLabel={props.previousLabel}
        nextLabel={props.nextLabel}
        // `doneLabel` names the button of the touch clients' sheet, which the popup has not.
        disabled={props.disabled}
      />
    );
  },
  Slider: ({ props }) =>
    props.range ? (
      <Slider
        label={props.label ?? ""}
        range
        values={[props.values?.start ?? props.min ?? 0, props.values?.end ?? props.max ?? 100]}
        onValuesChange={([start, end]) => props.setValues({ start, end })}
        min={props.min}
        max={props.max}
        step={props.step}
        disabled={props.disabled}
        showValue={props.showValue}
      />
    ) : (
      <Slider
        label={props.label ?? ""}
        value={props.value ?? props.min ?? 0}
        onChange={props.setValue}
        min={props.min}
        max={props.max}
        step={props.step}
        disabled={props.disabled}
        showValue={props.showValue}
      />
    ),
  Thumbnail: ({ props }) => (
    <Thumbnail
      src={sanitizeMediaUrl(props.src)}
      alt={props.alt ?? ""}
      ratio={props.ratio}
      badge={props.badge}
      progress={props.progress}
    />
  ),
  MediaCard: ({ props, buildChild }) => (
    <MediaCard
      layout={props.layout}
      src={sanitizeMediaUrl(props.src)}
      alt={props.alt}
      ratio={props.ratio}
      badge={props.badge}
      progress={props.progress}
      title={props.title ?? ""}
      meta={props.meta}
      leading={child(buildChild, props.leading)}
      action={child(buildChild, props.action)}
      onPress={send(props.onPress)}
    />
  ),
  SectionHeader: ({ props }) => (
    <SectionHeader
      title={props.title ?? ""}
      description={props.description}
      icon={glyph(props.icon)}
      level={props.level}
      action={
        props.action && {
          label: props.action.label ?? "",
          onPress: () => void props.action?.onPress?.(),
        }
      }
    />
  ),
  EmptyState: ({ props, buildChild }) =>
    props.icon === undefined ? null : (
      <EmptyState
        icon={icons[props.icon]}
        title={props.title ?? ""}
        description={props.description}
        action={child(buildChild, props.action)}
      />
    ),
  Accordion: ({ props, buildChild }) => (
    <Accordion
      items={(props.items ?? []).map((item) => ({
        value: item.value ?? "",
        title: item.title ?? "",
        description: item.description,
        content: child(buildChild, item.content),
      }))}
      expanded={props.expanded ?? []}
      onChange={props.setExpanded}
      multiple={props.multiple}
    />
  ),
  AlertDialog: ({ props }) => (
    <AlertDialog
      open={props.open ?? false}
      title={props.title ?? ""}
      description={props.description}
      tone={props.tone}
      confirmLabel={props.confirmLabel}
      cancelLabel={props.cancelLabel}
      loading={props.loading}
      onConfirm={send(props.onConfirm)}
      onCancel={() => {
        props.setOpen(false);
        void props.onCancel?.();
      }}
      onOpenChange={props.setOpen}
    />
  ),
  CodeBlock: ({ props }) => (
    <CodeBlock
      code={props.code ?? ""}
      language={props.language}
      title={props.title}
      showLineNumbers={props.showLineNumbers}
      copyable={props.copyable}
      copyLabel={props.copyLabel}
      copiedLabel={props.copiedLabel}
      onCopy={send(props.onCopy)}
    />
  ),
  Collapsible: ({ props, buildChild }) => (
    <Collapsible
      title={props.title ?? ""}
      open={props.open}
      disabled={props.disabled}
      onOpenChange={props.setOpen}
    >
      {children(buildChild, props.children)}
    </Collapsible>
  ),
  CopyButton: ({ props }) => (
    <CopyButton
      value={props.value ?? ""}
      label={props.label}
      copiedLabel={props.copiedLabel}
      variant={props.variant}
      size={props.size}
      disabled={props.disabled}
      copiedDuration={props.copiedDuration}
      onCopy={send(props.onCopy)}
    />
  ),
  DateTimePicker: ({ props }) => (
    <DateTimePicker
      label={props.label ?? ""}
      value={props.value}
      onValueChange={props.setValue}
      min={props.min}
      max={props.max}
      step={props.step}
      use24Hour={props.use24Hour}
      placeholder={props.placeholder}
      description={props.description}
      error={fieldError(props)}
      disabled={props.disabled}
      size={props.size}
    />
  ),
  Fieldset: ({ props, buildChild }) => (
    <Fieldset
      legend={props.legend ?? ""}
      description={props.description}
      error={props.error}
      disabled={props.disabled}
    >
      {children(buildChild, props.children)}
    </Fieldset>
  ),
  FormField: ({ props, buildChild }) => (
    <FormField
      label={props.label ?? ""}
      description={props.description}
      error={props.error}
      required={props.required}
      disabled={props.disabled}
    >
      {children(buildChild, props.children)}
    </FormField>
  ),
  TagInput: ({ props }) => (
    <TagInput
      label={props.label ?? ""}
      values={props.values ?? []}
      onValuesChange={props.setValues}
      suggestions={props.suggestions}
      placeholder={props.placeholder}
      description={props.description}
      error={fieldError(props)}
      maxTags={props.maxTags}
      allowDuplicates={props.allowDuplicates}
      disabled={props.disabled}
      size={props.size}
      removeLabel={props.removeLabel}
    />
  ),
};

export function createPointerViews(
  resolveTooltipVariant: (name: string | undefined) => TooltipVariantStyle | undefined = (name) =>
    name as TooltipVariantStyle | undefined,
): Views<PointerComponent> {
  return {
    CommandPalette: ({ props }) => (
      <CommandPalette
        open={props.open ?? false}
        onOpenChange={props.setOpen}
        label={props.label ?? "Command palette"}
        placeholder={props.placeholder}
        empty={props.empty}
        shortcut={props.shortcut}
        commands={(props.commands ?? []).map((cmd, index) => ({
          id: cmd.id ?? String(index),
          label: cmd.label ?? "",
          description: cmd.description,
          group: cmd.group,
          shortcut: cmd.shortcut,
          disabled: cmd.disabled,
        }))}
        onSelect={() => {
          props.setOpen(false);
          void props.onSelect?.();
        }}
      />
    ),
    Drawer: ({ props, buildChild }) => (
      <Drawer
        title={props.title ?? ""}
        open={props.open ?? false}
        side={props.side}
        description={props.description}
        dismissible={props.dismissible}
        closeLabel={props.closeLabel}
        actions={children(buildChild, props.actions)}
        onClose={() => {
          props.setOpen(false);
          void props.onClose?.();
        }}
      >
        {children(buildChild, props.children)}
      </Drawer>
    ),
    TreeView: ({ props }) => (
      <TreeView
        label={props.label ?? ""}
        nodes={mapTreeNodes(props.nodes ?? [])}
        expanded={props.expanded}
        selected={props.selected}
        multiple={props.multiple}
        onExpandedChange={props.setExpanded}
        onSelectedChange={props.setSelected}
      />
    ),
    Kbd: ({ props }) => <Kbd label={props.label ?? ""} />,
    HoverCard: ({ props, buildChild }) => (
      <HoverCard
        trigger={child(buildChild, props.trigger)}
        placement={props.placement}
        openDelay={props.openDelay}
        closeDelay={props.closeDelay}
        open={props.open ?? false}
        onOpenChange={props.setOpen}
      >
        {children(buildChild, props.children)}
      </HoverCard>
    ),
    Tooltip: ({ props, buildChild }) => (
      <Tooltip
        label={props.label ?? ""}
        shortcut={props.shortcut}
        placement={props.placement}
        variant={resolveTooltipVariant(props.variant)}
      >
        {child(buildChild, props.children)}
      </Tooltip>
    ),
  };
}

export const POINTER_VIEWS: Views<PointerComponent> = createPointerViews();

/**
 * The components of a catalog as A2UI's React renderer takes them: each view under the API the
 * catalog document gives it, so the schema an agent's message is checked against is the one
 * the document publishes, not a copy of it.
 */
export function implementations<Name extends keyof ResolvedProps>(
  apis: ReadonlyMap<string, ComponentApi>,
  views: Views<Name>,
): ReactComponentImplementation[] {
  return (Object.entries(views) as [Name, View<Name>][]).map(([name, view]) => {
    const api = apis.get(name);
    if (!api) throw new Error(`The catalog has no ${name}`);
    return createComponentImplementation(api, ({ props, buildChild }) =>
      view({ props: props as unknown as ResolvedProps[Name], buildChild }),
    );
  });
}
