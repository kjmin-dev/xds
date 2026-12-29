// What the views share. A view takes the props A2UI has resolved (values read from the data
// model, actions as functions, children as IDs) and hands them to the @acme/ui component of the
// same name, which draws it as anywhere else in the app: in the app's theme and modes, and with
// the app's Defaults for what the agent leaves out.
//
// The props are typed from the generated catalogs, so the type checker holds each catalog to
// the React library: an enumeration with a value the component does not take, or a prop of the
// wrong type, does not compile.

import { createComponentImplementation, type ReactComponentImplementation } from "@a2ui/react";
import type { ComponentApi } from "@a2ui/web_core";
import type { IconGlyph } from "@acme/tokens";
import { icons } from "@acme/tokens/icons-all";
import type {
  BadgeToneStyle,
  BannerToneStyle,
  ButtonVariantStyle,
  CardVariantStyle,
  ChipVariantStyle,
  TextVariantStyle,
  TooltipVariantStyle,
  TreeNode,
} from "@acme/ui";
import { Fragment, type ReactNode } from "react";
import type {
  CatalogIcon,
  CatalogTreeNode,
  ChildList,
  ResolvedProps,
} from "../generated/catalogs.ts";

export type BuildChild = (id: string, basePath?: string) => ReactNode;

/**
 * What a name of an option that a project may add to resolves to: the name itself for one of the
 * contract's, which the component takes, and the project's descriptor for one of its own.
 *
 * Each takes the names its catalog gives, so the built-in resolvers, which hand the name on, do
 * not compile once a catalog has a value the component does not take.
 */
export type Resolvers = {
  // keep-sorted start
  badgeTone: (name: ResolvedProps["Badge"]["tone"]) => BadgeToneStyle | undefined;
  bannerTone: (name: ResolvedProps["Banner"]["tone"]) => BannerToneStyle | undefined;
  buttonVariant: (name: ResolvedProps["Button"]["variant"]) => ButtonVariantStyle | undefined;
  cardVariant: (name: ResolvedProps["Card"]["variant"]) => CardVariantStyle | undefined;
  chipVariant: (name: ResolvedProps["Chip"]["variant"]) => ChipVariantStyle | undefined;
  textVariant: (name: ResolvedProps["Text"]["variant"]) => TextVariantStyle | undefined;
  tooltipVariant: (name: ResolvedProps["Tooltip"]["variant"]) => TooltipVariantStyle | undefined;
  // keep-sorted end
};

/** The resolvers of the published catalogs, which have the contract's names and no others. */
export const BUILT_IN: Resolvers = {
  // keep-sorted start
  badgeTone: (name) => name,
  bannerTone: (name) => name,
  buttonVariant: (name) => name,
  cardVariant: (name) => name,
  chipVariant: (name) => name,
  textVariant: (name) => name,
  tooltipVariant: (name) => name,
  // keep-sorted end
};

export type View<Name extends keyof ResolvedProps> = (args: {
  props: ResolvedProps[Name];
  buildChild: BuildChild;
  resolve: Resolvers;
}) => ReactNode;

/** The views of a catalog's components, one for each: a missing one does not compile. */
export type Views<Name extends keyof ResolvedProps> = { [Key in Name]: View<Key> };

export const glyph = (name: CatalogIcon | undefined): IconGlyph | undefined =>
  name === undefined ? undefined : icons[name];

export function mapTreeNodes(nodes: readonly CatalogTreeNode[] | undefined): TreeNode[] {
  return items(nodes).map((node) => ({
    ...node,
    icon: glyph(node.icon),
    children: node.children ? mapTreeNodes(node.children) : undefined,
  }));
}

/** A child slot: the component the agent named, or nothing. */
export const child = (buildChild: BuildChild, id: string | undefined) =>
  id === undefined ? undefined : buildChild(id);

/**
 * A list of children: the components the agent named, or one for each item of a list in the data
 * model, each reading that item.
 */
export function children(buildChild: BuildChild, list: ChildList | undefined): ReactNode {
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

/**
 * The items of a list an agent may bind to the data model. A2UI checks a list the agent writes
 * in a component against the catalog, and nothing checks what a path holds: anything that is not
 * a list is no items, and anything in it that is not an object is left out.
 */
export const items = <Item extends object>(list: readonly Item[] | undefined): readonly Item[] =>
  Array.isArray(list)
    ? list.filter((item: unknown): item is Item => typeof item === "object" && item !== null)
    : [];

/** The texts of such a list, for a component that takes plain ones. */
export const texts = (list: readonly string[] | undefined): string[] =>
  Array.isArray(list) ? list.map(String) : [];

/** A text of such a list's item, for a component that searches it or takes it apart. */
export const givenText = (value: string | undefined): string | undefined =>
  value === undefined ? undefined : String(value);

/** As `texts`, for a list that says something by not being given at all. */
export const givenTexts = (list: readonly string[] | undefined): string[] | undefined =>
  list === undefined ? undefined : texts(list);

/**
 * The value of a choice, for a field that shows whether there is one. An agent writes an empty text
 * for none, and so does a field that is cleared, unless an option stands for it.
 */
export const choice = (
  value: string | undefined,
  options: readonly { value?: string }[] | undefined,
): string | undefined =>
  value === "" && !items(options).some((option) => option.value === "") ? undefined : value;

/**
 * The numbers of such a list. What is no number stays in its place as one that is none, which a
 * chart leaves a gap for.
 */
export const numbers = (list: readonly number[] | undefined): number[] =>
  Array.isArray(list)
    ? list.map((item: unknown) => (typeof item === "number" ? item : Number.NaN))
    : [];

/**
 * The props the agent gave a value, to spread on a component. One that keeps its own state, such
 * as whether it is open, does so only while it is not given the prop at all.
 */
export const given = <Props extends object>(props: Props) =>
  Object.fromEntries(Object.entries(props).filter(([, value]) => value !== undefined)) as {
    [Key in keyof Props]?: Exclude<Props[Key], undefined>;
  };

/** An action with nothing to write first, called the way a component calls its handler. */
export const send = (action: (() => Promise<void>) | undefined) =>
  action === undefined ? undefined : () => void action();

/**
 * An action whose event has a value, which A2UI's actions have no place for: the value is written
 * to the path the agent bound, then the action is sent, whose context reads it there. Without a
 * path nothing is written.
 */
export const report =
  <Value,>(write: (value: Value) => void, action: (() => Promise<void>) | undefined) =>
  (value: Value) => {
    write(value);
    void action?.();
  };

/**
 * An address the agent gave a link, if it has a scheme that A2UI's own `openUrl` opens. Any
 * other is dropped, and the link only sends its action: a `javascript:` address would run in the
 * app's page.
 */
export const linkHref = (value: string | undefined) => {
  if (value === undefined) return undefined;
  try {
    const url = new URL(value, location.href);
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
};

/** A time an agent wrote as HH:MM, or none for anything else. */
export const time = (value: string | undefined) =>
  value !== undefined && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : undefined;

/** A valid calendar day: rejects malformed strings and impossible dates like 2026-02-30. */
export const day = (value: string | undefined) => {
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
export const fieldError = (props: { error?: string; validationErrors?: readonly string[] }) =>
  props.validationErrors?.[0] ?? props.error;

/** A button is disabled while one of its checks fails, as A2UI's own Button is. */
export const blocked = (props: { disabled?: boolean; isValid?: boolean }) =>
  props.disabled === true || props.isValid === false;

/**
 * A toggle that a person flips: when the agent bound `selected`, a press writes the other state
 * before the action is sent, so the action's context reads the new one.
 */
export const toggle =
  (props: {
    selected?: boolean;
    setSelected: (value: boolean) => void;
    onPress?: () => Promise<void>;
  }) =>
  () => {
    if (props.selected !== undefined) props.setSelected(!props.selected);
    void props.onPress?.();
  };

/** Views of some of the catalogs' components: those of one catalog, or of a part of one. */
export type SomeViews = Partial<Views<keyof ResolvedProps>>;

/**
 * The components of a catalog as A2UI's React renderer takes them: each view under the API the
 * catalog document gives it, so the schema an agent's message is checked against is the one
 * the document publishes, not a copy of it.
 */
export function implementations(
  apis: ReadonlyMap<string, ComponentApi>,
  views: SomeViews,
  resolve: Resolvers = BUILT_IN,
): ReactComponentImplementation[] {
  return Object.entries(views).map(([name, view]) => {
    const api = apis.get(name);
    if (!api) throw new Error(`The catalog has no ${name}`);
    // Each view takes the props of the component it is registered under, which the catalog
    // document gave the renderer: the views' own types hold the two together (Views).
    const draw = view as View<keyof ResolvedProps>;
    return createComponentImplementation(api, ({ props, buildChild }) =>
      draw({ props: props as unknown as ResolvedProps[keyof ResolvedProps], buildChild, resolve }),
    );
  });
}
