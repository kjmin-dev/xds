// A2UI's basic catalog drawn with the xds components. An agent that knows only the basic catalog
// names its components (`Button`, `TextField`, `ChoicePicker`) under the basic catalog's ID; the
// app registers `xdsBasicCatalog` in place of A2UI's `basicCatalog`, and those components are
// drawn by @acme/ui, in the app's theme and with its Defaults, as the xds catalogs' are.
//
// It is the basic catalog itself, with its ID, its document and its functions, and with only
// the implementations of some components replaced: what the agent was prompted with and what
// the renderer checks a message against do not change. The props are typed by A2UI's own
// component APIs, so a change of the basic catalog that a view does not follow does not compile.
//
// Row, Column, List, Video and AudioPlayer stay A2UI's: xds has no layout components and no
// players. docs/a2ui.md, "The basic catalog with xds components", says what each component maps
// to and what it leaves out.

import {
  createComponentImplementation,
  MarkdownComponentContext,
  type ReactCatalogComponent,
  type ReactComponentImplementation,
} from "@a2ui/react";
import { sanitizeMediaUrl } from "@a2ui/web_core";
import {
  basicCatalog,
  ButtonApi,
  CardApi,
  CheckBoxApi,
  ChoicePickerApi,
  DateTimeInputApi,
  DividerApi,
  IconApi,
  ImageApi,
  ModalApi,
  SliderApi,
  TabsApi,
  TextApi,
  TextFieldApi,
} from "@a2ui/web_core/catalogs/basic/v1";
import { icons } from "@acme/tokens/icons-all";
import {
  Avatar,
  Button,
  Card,
  Checkbox,
  Chip,
  ChipBar,
  DatePicker,
  Dialog,
  Divider,
  Icon,
  type IconName,
  RadioGroup,
  SearchField,
  Slider,
  Tabs,
  Text,
  TextField,
  Thumbnail,
  type ThumbnailRatio,
} from "@acme/ui";
import {
  type CSSProperties,
  createContext,
  type MouseEvent,
  useContext,
  useId,
  useState,
} from "react";

/**
 * The basic catalog's icons as xds draws them. Every name of the basic catalog has one, so an
 * icon an agent names is never left out; an icon given as `svgPath` is the agent's own drawing,
 * which the xds icons do not take.
 */
export const BASIC_ICONS = {
  accountCircle: "circle-user",
  add: "plus",
  arrowBack: "arrow-left",
  arrowForward: "arrow-right",
  attachFile: "paperclip",
  calendarToday: "calendar",
  call: "phone",
  camera: "camera",
  check: "check",
  close: "x",
  delete: "trash",
  download: "download",
  edit: "pencil",
  event: "calendar",
  error: "circle-alert",
  fastForward: "fast-forward",
  favorite: "heart",
  favoriteOff: "heart-off",
  folder: "folder",
  help: "circle-help",
  home: "house",
  info: "info",
  locationOn: "map-pin",
  lock: "lock",
  lockOpen: "lock-open",
  mail: "mail",
  menu: "menu",
  moreHoriz: "ellipsis",
  moreVert: "ellipsis-vertical",
  notifications: "bell",
  notificationsOff: "bell-off",
  pause: "pause",
  payment: "credit-card",
  person: "user",
  phone: "smartphone",
  photo: "image",
  play: "play",
  print: "printer",
  refresh: "rotate-cw",
  rewind: "rewind",
  search: "search",
  send: "send",
  settings: "settings",
  share: "share-2",
  shoppingCart: "shopping-cart",
  skipNext: "skip-forward",
  skipPrevious: "skip-back",
  star: "star",
  starHalf: "star-half",
  starOff: "star-off",
  stop: "square",
  upload: "upload",
  visibility: "eye",
  visibilityOff: "eye-off",
  volumeDown: "volume-1",
  volumeMute: "volume",
  volumeOff: "volume-x",
  volumeUp: "volume-2",
  warning: "triangle-alert",
} as const satisfies Record<string, IconName>;

type BasicIcon = keyof typeof BASIC_ICONS;

const isBasicIcon = (name: unknown): name is BasicIcon =>
  typeof name === "string" && Object.hasOwn(BASIC_ICONS, name);

/**
 * Inside a Button the child is its label, which takes the button's own type: a Text there is
 * bare text, not a paragraph with the body's type.
 */
const InButton = createContext(false);

/** A basic component's `weight`: its share of a Row or a Column, put on the xds root. */
const weighted = (weight: number | undefined): CSSProperties | undefined =>
  weight === undefined ? undefined : { flex: weight };

/** The message a field shows: the first failing check's. */
const firstError = (props: { validationErrors?: readonly string[] }) => props.validationErrors?.[0];

/** The accessible name the agent gave, which stands in for a visible label the basic API lacks. */
const named = (props: { accessibility?: { label?: string } }) => props.accessibility?.label;

/** A Markdown text as the app renders it, when it gave A2UI a component for it. */
function Markdown({ text }: { text: string }) {
  const Renderer = useContext(MarkdownComponentContext);
  return Renderer ? <Renderer markdown={text} /> : text;
}

const text = createComponentImplementation(TextApi, ({ props }) => {
  const inButton = useContext(InButton);
  const rendersMarkdown = useContext(MarkdownComponentContext) !== undefined;
  const value = props.text ?? "";
  // A2UI renders a body as Markdown and a caption as plain text.
  if (inButton) return props.variant === "caption" ? value : <Markdown text={value} />;
  return props.variant === "caption" ? (
    <Text variant="footnote" tone="secondary" style={weighted(props.weight)}>
      {value}
    </Text>
  ) : (
    <Text
      // A rendered Markdown document holds its own paragraphs.
      as={rendersMarkdown ? "div" : "p"}
      variant="body"
      tone="primary"
      style={weighted(props.weight)}
    >
      <Markdown text={value} />
    </Text>
  );
});

/** The basic catalog's three looks of a button, as the xds variants. */
const BUTTON_VARIANT = { default: "secondary", primary: "primary", borderless: "ghost" } as const;

const button = createComponentImplementation(ButtonApi, ({ props, buildChild }) => (
  <Button
    variant={BUTTON_VARIANT[props.variant ?? "default"]}
    // A button whose checks fail stays disabled, as A2UI's own does.
    disabled={props.isValid === false}
    aria-label={named(props)}
    onPress={() => void props.action?.()}
    style={weighted(props.weight)}
  >
    <InButton value={true}>{buildChild(props.child)}</InButton>
  </Button>
));

/** The basic catalog's kinds of text field, as the xds field's input types. */
const FIELD_TYPE = {
  shortText: { type: "text" },
  longText: { type: "text", multiline: true },
  number: { type: "number", inputMode: "decimal" },
  obscured: { type: "password" },
} as const;

const textField = createComponentImplementation(TextFieldApi, ({ props }) => {
  const kind = FIELD_TYPE[props.variant ?? "shortText"];
  return (
    <TextField
      label={props.label ?? ""}
      // A number field's value may be a number in the data model.
      value={props.value === undefined ? "" : String(props.value)}
      onChange={props.setValue}
      placeholder={props.placeholder}
      error={firstError(props)}
      type={kind.type}
      inputMode={"inputMode" in kind ? kind.inputMode : undefined}
      multiline={"multiline" in kind}
      style={weighted(props.weight)}
    />
  );
});

/**
 * A failing check's message under a control that has no error of its own. The region is there
 * before the message is, so that the message is announced when it appears.
 */
function CheckError({ message, id }: { message: string | undefined; id: string }) {
  return (
    <span id={id} className="acme-a2ui-check-error" aria-live="polite">
      {message === undefined ? null : (
        <Text as="span" variant="footnote" tone="danger">
          {message}
        </Text>
      )}
    </span>
  );
}

const checkBox = createComponentImplementation(CheckBoxApi, ({ props }) => {
  const errorId = useId();
  const error = firstError(props);
  return (
    <div
      className="acme-a2ui-field"
      aria-describedby={error === undefined ? undefined : errorId}
      aria-invalid={error === undefined ? undefined : true}
      style={weighted(props.weight)}
    >
      <Checkbox label={props.label} checked={props.value ?? false} onChange={props.setValue} />
      <CheckError message={error} id={errorId} />
    </div>
  );
});

type Option = { label?: string; value: string };

const choicePicker = createComponentImplementation(ChoicePickerApi, ({ props }) => {
  const [filter, setFilter] = useState("");
  const errorId = useId();
  const labelId = useId();
  const label = props.label ?? named(props) ?? "";
  const multiple = props.variant === "multipleSelection";
  const selected: readonly string[] = props.value ?? [];
  const error = firstError(props);
  const query = filter.trim().toLowerCase();
  const options: Option[] = (props.options ?? []).filter(
    (option) =>
      !props.filterable || query === "" || (option.label ?? "").toLowerCase().includes(query),
  );
  const toggle = (value: string) =>
    props.setValue(
      multiple
        ? selected.includes(value)
          ? selected.filter((each) => each !== value)
          : [...selected, value]
        : [value],
    );

  const search = props.filterable ? (
    <SearchField label={label} value={filter} onChange={setFilter} />
  ) : null;

  if (props.displayStyle === "chips") {
    return (
      <div
        role="group"
        className="acme-a2ui-field"
        aria-labelledby={props.label === undefined ? undefined : labelId}
        aria-describedby={error === undefined ? undefined : errorId}
        aria-invalid={error === undefined ? undefined : true}
        style={weighted(props.weight)}
      >
        {props.label === undefined ? null : (
          <span id={labelId}>
            <Text as="span" variant="label" tone="primary">
              {props.label}
            </Text>
          </span>
        )}
        {search}
        <ChipBar label={label}>
          {options.map((option) => (
            <Chip
              key={option.value}
              label={option.label ?? option.value}
              selected={selected.includes(option.value)}
              onPress={() => toggle(option.value)}
            />
          ))}
        </ChipBar>
        <CheckError message={error} id={errorId} />
      </div>
    );
  }

  if (!multiple) {
    return (
      <div className="acme-a2ui-field" style={weighted(props.weight)}>
        {search}
        <RadioGroup
          label={label}
          options={options.map((option) => ({
            value: option.value,
            label: option.label ?? option.value,
          }))}
          value={selected[0]}
          onChange={(value) => props.setValue([value])}
          error={error}
        />
      </div>
    );
  }

  // A group named by its label, as a fieldset is by its legend, without a legend's own layout.
  return (
    <div
      role="group"
      className="acme-a2ui-field"
      aria-labelledby={labelId}
      aria-describedby={error === undefined ? undefined : errorId}
      aria-invalid={error === undefined ? undefined : true}
      style={weighted(props.weight)}
    >
      <span id={labelId}>
        <Text as="span" variant="label" tone="primary">
          {label}
        </Text>
      </span>
      {search}
      {options.map((option) => (
        <Checkbox
          key={option.value}
          label={option.label ?? option.value}
          checked={selected.includes(option.value)}
          onChange={() => toggle(option.value)}
        />
      ))}
      <CheckError message={error} id={errorId} />
    </div>
  );
});

const slider = createComponentImplementation(SliderApi, ({ props }) => {
  const errorId = useId();
  const error = firstError(props);
  const min = props.min ?? 0;
  const max = props.max;
  // `steps` is how many steps the range has, where the xds slider takes the size of one.
  const step = props.steps !== undefined && props.steps > 0 ? (max - min) / props.steps : undefined;
  return (
    <div
      className="acme-a2ui-field"
      aria-describedby={error === undefined ? undefined : errorId}
      aria-invalid={error === undefined ? undefined : true}
      style={weighted(props.weight)}
    >
      <Slider
        label={props.label ?? named(props) ?? ""}
        value={props.value ?? min}
        onChange={props.setValue}
        min={min}
        max={max}
        step={step}
        showValue={true}
      />
      <CheckError message={error} id={errorId} />
    </div>
  );
});

/** The valid calendar day of an ISO 8601 date or date-time, rejecting impossible dates like 2026-02-30. */
const day = (value: string | undefined) => {
  if (value === undefined) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const d = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, d));
  return check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === d
    ? `${match[1]}-${match[2]}-${match[3]}`
    : undefined;
};

/** Extracts HH:MM for `<input type="time">` from either a bare time or a full ISO datetime. */
const timePart = (value: string): string => {
  const iso = /T(\d{2}:\d{2})/.exec(value);
  if (iso?.[1]) return iso[1];
  const bare = /^(\d{2}:\d{2})/.exec(value);
  return bare?.[1] ?? "";
};

/** Extracts YYYY-MM-DDTHH:MM for `<input type="datetime-local">`. */
const dateTimePart = (value: string): string => {
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/.exec(value);
  return match?.[1] ?? "";
};

const dateTimeInput = createComponentImplementation(DateTimeInputApi, ({ props }) => {
  const enableTime = props.enableTime ?? false;
  // A2UI asks for a date when the agent enables neither.
  const enableDate = props.enableDate ?? !enableTime;
  const label = props.label ?? named(props) ?? "";
  const value = props.value ?? "";
  if (enableDate && !enableTime) {
    return (
      <DatePicker
        label={label}
        value={day(value)}
        onChange={props.setValue}
        min={day(props.min)}
        max={day(props.max)}
        error={firstError(props)}
        style={weighted(props.weight)}
      />
    );
  }
  // A time is the field's native input, as A2UI's is: it takes any minute, where a TimePicker
  // offers times a step apart, which the basic catalog does not say.
  return (
    <TextField
      label={label}
      value={enableDate ? dateTimePart(value) : timePart(value)}
      onChange={(next) => props.setValue(enableDate && next !== "" ? `${next}:00` : next)}
      type={enableDate ? "datetime-local" : "time"}
      error={firstError(props)}
      style={weighted(props.weight)}
    />
  );
});

const card = createComponentImplementation(CardApi, ({ props, buildChild }) => (
  <Card style={weighted(props.weight)}>{buildChild(props.child)}</Card>
));

const divider = createComponentImplementation(DividerApi, ({ props }) => (
  <Divider
    className={props.axis === "vertical" ? "acme-a2ui-divider--vertical" : undefined}
    style={weighted(props.weight)}
  />
));

const icon = createComponentImplementation(IconApi, ({ props }) =>
  isBasicIcon(props.name) ? (
    <Icon
      icon={icons[BASIC_ICONS[props.name]]}
      label={named(props)}
      style={weighted(props.weight)}
    />
  ) : null,
);

/** The basic catalog's pictures other than an avatar, as thumbnails of a ratio and a width. */
const PICTURE: Record<string, { ratio: ThumbnailRatio; style?: CSSProperties }> = {
  icon: { ratio: "1:1", style: { width: "var(--a2ui-image-icon-size)" } },
  smallFeature: { ratio: "1:1", style: { maxWidth: "var(--a2ui-image-small-feature-size)" } },
  mediumFeature: { ratio: "16:9" },
  largeFeature: { ratio: "16:9" },
  header: { ratio: "16:9" },
};

const image = createComponentImplementation(ImageApi, ({ props }) => {
  const alt = named(props) ?? props.description ?? "";
  // The agent's address, only if it is one A2UI's own Image would load: http, https or data.
  const src = sanitizeMediaUrl(props.url);
  if (props.variant === "avatar") {
    return <Avatar name={alt} src={src} size="lg" style={weighted(props.weight)} />;
  }
  const picture = PICTURE[props.variant ?? "mediumFeature"] ?? { ratio: "16:9" };
  return (
    <Thumbnail
      src={src}
      alt={alt}
      ratio={picture.ratio}
      style={{ ...picture.style, ...weighted(props.weight) }}
    />
  );
});

const tabs = createComponentImplementation(TabsApi, ({ props, buildChild }) => {
  const [active, setActive] = useState(0);
  const list = props.tabs ?? [];
  // The agent may send fewer tabs than were there.
  const index = active < list.length ? active : 0;
  const shown = list[index];
  return (
    <div className="acme-a2ui-tabs" style={weighted(props.weight)}>
      <Tabs
        items={list.map((tab, at) => ({ value: String(at), label: tab.title ?? "" }))}
        value={String(index)}
        onChange={(value) => setActive(Number(value))}
        label={named(props) ?? ""}
      />
      {shown ? buildChild(shown.child) : null}
    </div>
  );
});

/** The accessible name of the control a person pressed, to title the dialog it opens. */
function nameOf(event: MouseEvent): string {
  const control = (event.target as Element).closest("button, [role='button'], a");
  return control?.getAttribute("aria-label") ?? control?.textContent?.trim() ?? "";
}

const modal = createComponentImplementation(ModalApi, ({ props, buildChild }) => {
  const [opened, setOpened] = useState<string | undefined>(undefined);
  const [everOpened, setEverOpened] = useState(false);
  return (
    <>
      {/* A2UI opens the modal on any press inside the trigger, which keeps its own action.
          When weighted inside a Row/Column, use a flex box instead of `display: contents` so
          `flex: weight` takes effect. */}
      <div
        className={props.weight === undefined ? "acme-a2ui-trigger" : undefined}
        onClick={(event) => {
          if ((event.target as Element).closest("[disabled], [aria-disabled='true']")) return;
          setEverOpened(true);
          setOpened(nameOf(event));
        }}
        style={weighted(props.weight)}
      >
        {buildChild(props.trigger)}
      </div>
      <Dialog
        open={opened !== undefined}
        // The basic Modal has no title: the agent's accessible name, or the trigger's label.
        title={named(props) ?? opened ?? ""}
        onClose={() => setOpened(undefined)}
      >
        {/* Keep content mounted through Dialog's exit animation once opened; Dialog itself returns
            null before open and after exit finishes. */}
        {everOpened ? buildChild(props.content) : null}
      </Dialog>
    </>
  );
});

/** The basic catalog's components that xds draws, by name. */
const REPLACED: Record<string, ReactComponentImplementation> = {
  Text: text,
  Image: image,
  Icon: icon,
  Card: card,
  Tabs: tabs,
  Modal: modal,
  Divider: divider,
  Button: button,
  TextField: textField,
  CheckBox: checkBox,
  ChoicePicker: choicePicker,
  Slider: slider,
  DateTimeInput: dateTimeInput,
};

/** The names of the basic catalog's components that xds draws, and of those it leaves to A2UI. */
export const BASIC_DRAWN = Object.keys(REPLACED);
export const BASIC_KEPT = [...basicCatalog.components.keys()].filter((name) => !(name in REPLACED));

/**
 * A2UI's basic catalog, with xds drawing every component it has a counterpart for. Register it
 * in place of `basicCatalog`, never beside it: both have the basic catalog's ID.
 */
export const xdsBasicCatalog = basicCatalog.withEntries<ReactCatalogComponent>(
  [...basicCatalog.components.values()].map((entry) => REPLACED[entry.name] ?? entry),
  [...basicCatalog.functions.values()],
);
