// Writes the xds catalogs for A2UI from the component contract, design/components.json, and
// checks each component's `a2ui` entry against it. `mise run tokens` writes them and
// `mise run check:generated` fails when they are stale, as with the token files:
//
//   a2ui/generated/v1/{catalog,pointer,touch}.json      the catalog documents, served by the
//                                                         documentation site under their IDs
//   packages/a2ui-react/src/generated/catalogs.ts         the same documents for the React
//                                                         implementations, with the props each
//                                                         implementation receives as types
//
// A catalog names what an agent may draw, so its names and options are the contract's. What the
// contract does not say, an `a2ui` entry adds: the type of each field, the props a component
// takes beyond its fields (a Button's label), the one value a person changes, which A2UI binds
// both ways, and what the component does while one of A2UI's checks fails. A component that
// belongs to the app and not to an agent's surface has `omit` with the reason instead.
//
// Like the token generator, this needs Node and nothing installed.

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { caseOutputs, readCases } from "./cases.ts";
import { docOutputs } from "./docs.ts";

/** The version of A2UI's specification the catalogs are written for. */
export const PROTOCOL_VERSION = "1.0";

/**
 * Where the documentation site serves the catalogs. A catalog's ID is its address, and the
 * version in the path changes when a catalog changes in a way that breaks what an agent was
 * prompted with (docs/a2ui.md, "Versions").
 */
export const CATALOG_BASE = "https://xds.studiocyf.app/a2ui/v1/";

const BASIC_CATALOG = "https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json";
const COMMON = "common_types.json#/$defs/";
const JSON_SCHEMA = "https://json-schema.org/draft/2020-12/schema";

export type CatalogName = "core" | "pointer" | "touch";

const CATALOGS: Record<CatalogName, { file: string; title: string; description: string }> = {
  core: {
    file: "catalog.json",
    title: "xds",
    description:
      "The components of the xds design system that every client has, drawn in the app's own theme.",
  },
  pointer: {
    file: "pointer.json",
    title: "xds for a pointer",
    description:
      "The xds components that only clients with a mouse or a trackpad have: the web and the desktop.",
  },
  touch: {
    file: "touch.json",
    title: "xds for touch",
    description:
      "The xds components that only clients for a touch screen have: React Native, Compose and Flutter.",
  },
};

export const catalogId = (name: CatalogName) => `${CATALOG_BASE}${CATALOGS[name].file}`;

// ----------------------------------------------------------------------------- the contract

type PropType =
  | "string"
  | "number"
  | "nullableNumber"
  | "boolean"
  | "numbers"
  | "strings"
  | "date"
  | "time"
  | "dateRange"
  | "treeNodes"
  | "numberRange"
  | "icon"
  | "key"
  | "child"
  | "children"
  | "action"
  | "enum"
  | "list"
  | "object";

type Prop = {
  type: PropType;
  description?: string;
  required?: boolean;
  /** The values of an `enum`. */
  values?: (string | number | boolean)[];
  /** The props of each item of a `list`. */
  item?: Record<string, Prop>;
  /** The props of an `object`. */
  props?: Record<string, Prop>;
  /**
   * A `list`, an `object` or an `enum` an agent may also give whole as a path in the data model,
   * which an `updateDataModel` then replaces without the component being sent again, and which
   * the component writes when the entry names it in `value`.
   */
  bind?: boolean;
  /**
   * The prop that holds what the event of an `action` says: which item was chosen, the page asked
   * for. An action has no value of its own, so the component writes it to the path the prop is
   * bound to before it sends the action, whose `context` reads it. One that is not in `value` is
   * the agent's own, such as the text a CopyButton copies, and nothing has to be written.
   */
  carries?: string;
};

/**
 * What an agent's surface is held to beyond the shape of a message, where a component's purpose
 * says it in words a program can check. `xds a2ui validate` reports each as a warning, with the
 * rule's message: a surface that breaks one is still drawn.
 */
export type Rule = { message: string } & (
  | {
      /** At most one component of a view has these values of the contract's options. */
      once: Record<string, string>;
    }
  | {
      /** The list prop whose items are counted, and how many it may have. */
      count: string;
      min?: number;
      max?: number;
    }
  | {
      /** The child in this prop is given without this prop of its own. */
      slot: string;
      without: string;
    }
);

export type Entry =
  | { omit: string }
  | {
      props: Record<string, Prop>;
      /**
       * The prop or flag a person changes, which A2UI binds both ways. A component that changes
       * one of two, as a Select changes `value` or, with `multiple`, `values`, names both.
       */
      value?: string | string[];
      /**
       * What the component does while one of A2UI's checks fails: show its message as the
       * component's `error`, or be disabled, as a button that submits a form is.
       */
      checks?: "error" | "disable";
      rules?: Rule[];
      /**
       * The values of `value` that an agent may also give as they are, to show a state it holds:
       * a table's sort, which a person changes only where a column is sortable, or the step a
       * flow has reached. A literal there is not a value nobody can change.
       */
      shows?: string[];
      /**
       * The component opens over the page, and what it holds is a view of its own: a dialog's
       * primary action is not the page's. The control that opens it stays in the page's.
       */
      view?: true;
    };

export type Component = {
  name: string;
  purpose: string;
  accessibility: string;
  options?: Record<string, string[]>;
  clients: Record<string, unknown>;
  api?: { events?: Record<string, { type: string }> };
  differences?: { option?: string; value?: string; kind: string; note: string }[];
  a2ui?: Entry;
};

const TYPES = new Set<PropType>([
  "string",
  "number",
  "nullableNumber",
  "boolean",
  "numbers",
  "strings",
  "date",
  "time",
  "dateRange",
  "treeNodes",
  "numberRange",
  "icon",
  "key",
  "child",
  "children",
  "action",
  "enum",
  "list",
  "object",
]);

/** The types A2UI binds to a path, so that a component can write the value back. */
const BINDABLE = new Set<PropType>([
  "string",
  "number",
  "nullableNumber",
  "boolean",
  "numbers",
  "strings",
  "date",
  "time",
  "dateRange",
  "numberRange",
]);

/** What a list read from the data model cannot hold: the data model has values, not components. */
const NOT_DATA = new Set<PropType>(["child", "children", "action"]);

/** Whether an agent may bind the prop to a path: a type A2UI binds, or one the entry says. */
const bindable = (prop: Prop | undefined) =>
  prop !== undefined && (BINDABLE.has(prop.type) || prop.bind === true);

/** Option groups that hold names rather than values. */
const NAME_GROUPS = new Set(["flags", "fields"]);

class CatalogError extends Error {}

/** The props and flags of an entry that A2UI binds both ways. */
const boundOf = (entry: Exclude<Entry, { omit: string }>): string[] =>
  entry.value === undefined ? [] : [entry.value].flat();

/** The prop a component writes before it sends the action, if the action has a value to carry. */
const carriedBy = (entry: Exclude<Entry, { omit: string }>, prop: Prop) =>
  prop.carries !== undefined && boundOf(entry).includes(prop.carries) ? prop.carries : undefined;

function checkProp(where: string, name: string, prop: Prop) {
  if (!TYPES.has(prop.type)) throw new CatalogError(`${where}: ${name} has no type A2UI knows`);
  if (prop.type === "enum" && !prop.values?.length)
    throw new CatalogError(`${where}: ${name} is an enum without values`);
  if (prop.type === "list" || prop.type === "object") {
    const props = prop.type === "list" ? prop.item : prop.props;
    if (!props || Object.keys(props).length === 0)
      throw new CatalogError(`${where}: ${name} has no ${prop.type === "list" ? "item" : "props"}`);
    for (const [inner, innerProp] of Object.entries(props)) {
      checkProp(`${where}.${name}`, inner, innerProp);
      if (prop.bind && NOT_DATA.has(innerProp.type))
        throw new CatalogError(
          `${where}: ${name} is bound to the data model, which cannot hold its ${inner}`,
        );
    }
  }
  if (
    prop.bind !== undefined &&
    (prop.bind !== true || !["list", "object", "enum"].includes(prop.type))
  )
    throw new CatalogError(`${where}: only a list, an object or an enum is given "bind": true`);
  if (prop.carries !== undefined && prop.type !== "action")
    throw new CatalogError(`${where}: only an action carries a value, and ${name} is not one`);
}

/** Whether the contract's event hands its handler a value: `(id: string) => void`. */
const hasValue = (event: { type: string } | undefined) =>
  event !== undefined && !/^\(\s*\)/.test(event.type);

/**
 * The contract's own names reach an agent unchanged: every field is a prop, every flag a boolean
 * and every other option an enumeration, so an entry may add props but not rename or drop one.
 */
export function checkEntry(component: Component, entry: Entry) {
  const where = `design/components.json: ${component.name}.a2ui`;
  if ("omit" in entry) {
    if (Object.keys(entry).length !== 1 || !entry.omit.trim())
      throw new CatalogError(`${where}: give only the reason it is left out, in "omit"`);
    return;
  }
  const options = component.options ?? {};
  const flags = options.flags ?? [];
  for (const [name, prop] of Object.entries(entry.props)) {
    checkProp(where, name, prop);
    if (flags.includes(name) || (name in options && !NAME_GROUPS.has(name)))
      throw new CatalogError(
        `${where}: ${name} is an option of the contract, which gives its type`,
      );
  }
  for (const field of options.fields ?? []) {
    if (!(field in entry.props))
      throw new CatalogError(`${where}: the contract's field ${field} has no prop`);
  }
  for (const value of boundOf(entry)) {
    const prop = entry.props[value];
    if (!flags.includes(value) && !bindable(prop))
      throw new CatalogError(`${where}: value ${value} is not a flag or a prop A2UI binds`);
  }
  // An action that keeps what its event says from the agent tells it only that something happened.
  for (const [name, { type, carries }] of Object.entries(entry.props)) {
    if (type !== "action") continue;
    if (carries === undefined) {
      if (hasValue(component.api?.events?.[name]))
        throw new CatalogError(
          `${where}: the event ${name} has a value, which an action has not: name the prop that holds it in "carries"`,
        );
    } else if (!(carries in entry.props) && !flags.includes(carries))
      throw new CatalogError(`${where}: ${name} carries ${carries}, which is not a prop or a flag`);
  }
  if (entry.checks === "error" && entry.props.error?.type !== "string")
    throw new CatalogError(`${where}: checks needs an error prop to show their messages in`);
  if (entry.checks === "disable" && !flags.includes("disabled"))
    throw new CatalogError(`${where}: checks needs a disabled flag to disable the component`);
  if (entry.checks !== undefined && entry.checks !== "error" && entry.checks !== "disable")
    throw new CatalogError(`${where}: checks is "error" or "disable"`);
  for (const shown of entry.shows ?? []) {
    if (!boundOf(entry).includes(shown))
      throw new CatalogError(`${where}: shows names ${shown}, which is not one of value`);
  }
  if (entry.view !== undefined && entry.view !== true)
    throw new CatalogError(`${where}: view is true, or left out`);
  for (const rule of entry.rules ?? []) checkRule(where, component, entry, rule);
}

/** A rule names what the contract and the entry have, so that it cannot check nothing. */
function checkRule(
  where: string,
  component: Component,
  entry: Exclude<Entry, { omit: string }>,
  rule: Rule,
) {
  if (typeof rule.message !== "string" || !rule.message.trim())
    throw new CatalogError(`${where}: a rule says what to do instead, in "message"`);
  const kinds = ["once", "count", "slot"].filter((kind) => kind in rule);
  if (kinds.length !== 1)
    throw new CatalogError(`${where}: a rule is one of "once", "count" and "slot"`);
  if ("once" in rule) {
    const pairs = Object.entries(rule.once);
    if (pairs.length === 0) throw new CatalogError(`${where}: once names an option and its value`);
    for (const [option, value] of pairs) {
      const values = NAME_GROUPS.has(option) ? undefined : component.options?.[option];
      if (!values?.includes(value))
        throw new CatalogError(
          `${where}: once names ${option} "${value}", which the contract lacks`,
        );
    }
  } else if ("count" in rule) {
    if (entry.props[rule.count]?.type !== "list")
      throw new CatalogError(`${where}: count names ${rule.count}, which is not a list`);
    if (rule.min === undefined && rule.max === undefined)
      throw new CatalogError(`${where}: count gives a min, a max or both`);
  } else {
    if (entry.props[rule.slot]?.type !== "child")
      throw new CatalogError(`${where}: slot names ${rule.slot}, which is not a child`);
    if (typeof rule.without !== "string" || !rule.without)
      throw new CatalogError(`${where}: slot says which prop the child is given without`);
  }
}

// ----------------------------------------------------------------------------- the documents

type Schema = Record<string, unknown>;

const ref = (name: string, description?: string): Schema => ({
  $ref: `${COMMON}${name}`,
  ...(description ? { description } : {}),
});

function propSchema(prop: Prop, defs: Set<string>): Schema {
  const description = prop.description;
  switch (prop.type) {
    case "string":
      return ref("DynamicString", description);
    case "number":
      return ref("DynamicNumber", description);
    case "nullableNumber":
      return {
        anyOf: [ref("DynamicNumber"), { type: "null" }],
        ...(description ? { description } : {}),
      };
    case "boolean":
      return ref("DynamicBoolean", description);
    case "numbers":
      return {
        type: "array",
        items: { type: "number" },
        ...(description ? { description } : {}),
      };
    case "strings":
      return ref("DynamicStringList", description);
    case "date":
      return ref(
        "DynamicString",
        ["A day, written YYYY-MM-DD.", description].filter(Boolean).join(" "),
      );
    case "time":
      return ref(
        "DynamicString",
        ["A time of day, written HH:MM on a 24-hour clock.", description].filter(Boolean).join(" "),
      );
    case "dateRange":
      defs.add("DateRange");
      return {
        oneOf: [{ $ref: "#/$defs/DateRange" }, { $ref: `${COMMON}DataBinding` }],
        ...(description ? { description } : {}),
      };
    case "numberRange":
      defs.add("NumberRange");
      return {
        oneOf: [{ $ref: "#/$defs/NumberRange" }, { $ref: `${COMMON}DataBinding` }],
        ...(description ? { description } : {}),
      };
    case "icon":
      defs.add("IconName");
      return { $ref: "#/$defs/IconName", ...(description ? { description } : {}) };
    case "key":
      return { type: "string", ...(description ? { description } : {}) };
    case "child":
      return ref("Child", description);
    case "children":
      return ref("ChildList", description);
    case "action":
      return ref("Action", description);
    case "enum": {
      const values = prop.values ?? [];
      const schema = { type: typeof values[0], enum: values };
      return prop.bind
        ? bound(schema, description)
        : { ...schema, ...(description ? { description } : {}) };
    }
    case "treeNodes":
      defs.add("TreeNode");
      defs.add("IconName");
      return { type: "array", items: { $ref: "#/$defs/TreeNode" } };
    case "list": {
      const items = objectSchema(prop.item ?? {}, defs);
      return prop.bind
        ? bound({ type: "array", items }, description)
        : { type: "array", ...(description ? { description } : {}), items };
    }
    case "object": {
      const schema = objectSchema(prop.props ?? {}, defs);
      return prop.bind
        ? bound(schema, description)
        : { ...schema, ...(description ? { description } : {}) };
    }
  }
}

/**
 * A list, an object or an enumeration an agent may bind, with the path beside it: the renderer reads the whole
 * value from the data model then, as it reads a string.
 */
function bound(schema: Schema, description: string | undefined): Schema {
  return {
    oneOf: [schema, { $ref: `${COMMON}DataBinding` }],
    ...(description ? { description } : {}),
  };
}

function objectSchema(props: Record<string, Prop>, defs: Set<string>): Schema {
  const required = Object.entries(props)
    .filter(([, prop]) => prop.required)
    .map(([name]) => name);
  return {
    type: "object",
    properties: Object.fromEntries(
      Object.entries(props).map(([name, prop]) => [name, propSchema(prop, defs)]),
    ),
    ...(required.length > 0 ? { required } : {}),
    additionalProperties: false,
  };
}

/**
 * A component's definition, laid out as the definitions of A2UI's basic catalog are. Its own
 * props come first, then the contract's options, then its flags.
 */
function componentSchema(
  component: Component,
  entry: Exclude<Entry, { omit: string }>,
  defs: Set<string>,
) {
  const properties: Schema = { component: { const: component.name } };
  const required = ["component"];
  for (const [name, prop] of Object.entries(entry.props)) {
    // An option only some clients have is still the contract's: an agent may give it, and a
    // client without it leaves it out, as the contract's differences say.
    const only = component.differences?.find(
      (difference) => difference.kind === "only" && difference.option === name && !difference.value,
    );
    const carried = carriedBy(entry, prop);
    const described = {
      ...prop,
      description:
        [
          prop.description,
          carried &&
            `Bind \`${carried}\` to a path: what the person did is written there before this is sent, and the event's \`context\` reads it.`,
          only && `Only some clients use it: ${only.note}`,
        ]
          .filter(Boolean)
          .join(" ") || undefined,
    };
    properties[name] = propSchema(described, defs);
    if (prop.required) required.push(name);
  }
  for (const [group, values] of Object.entries(component.options ?? {})) {
    if (NAME_GROUPS.has(group)) continue;
    properties[group] = { type: "string", enum: values };
  }
  for (const flag of component.options?.flags ?? []) {
    properties[flag] = ref(
      "DynamicBoolean",
      boundOf(entry).includes(flag) ? "Bind it to a path, which the component writes." : undefined,
    );
  }
  const own = { type: "object", properties, required };
  return entry.checks
    ? { type: "object", description: component.purpose, allOf: [ref("Checkable"), own] }
    : { ...own, description: component.purpose };
}

function instructions(name: CatalogName, components: Component[]): string {
  const id = catalogId(name);
  const which = {
    core: "the components of the xds design system that every client has",
    pointer:
      "the xds components that only clients with a pointer have, beside those of the xds catalog",
    touch: "the xds components that only clients for touch have, beside those of the xds catalog",
  }[name];
  const lines = [
    `These are ${which}. The app draws them in its own theme, in light and dark mode, so a component takes no colors, fonts or sizes: choose among its variants, sizes and tones instead.`,
    "",
    `Lay them out with Row, Column and List from A2UI's basic catalog, which has no xds counterpart. A surface mixes catalogs: create it with ${name === "core" ? "this catalog" : `the xds catalog (${catalogId("core")})`} as its default, give Row, Column and List \`"@catalogId": "${BASIC_CATALOG}"\`, and give a function call, such as \`required\` in a check or \`formatString\`, \`"catalogId": "${BASIC_CATALOG}"\`. ${name === "core" ? "" : `Give each component of this catalog \`"@catalogId": "${id}"\`. `}Leave out a component's options to take the app's defaults.`,
    "",
    "A component that a person changes (a field, a switch, a select) reads its value from a path in the data model and writes it back there: bind `value`, or `checked`, `selected`, `open` or `expanded`, with `{\"@path\": ...}`. An action, such as a Button's `onPress`, sends an event to the agent; put the paths it needs in the event's `context`. An action has no value of its own: which item was chosen, or the order after a move, is in the path of the prop its description names. A field shows the message of a failing check in `@checks` as its error, and a Button with checks is disabled while one fails.",
    "",
    "## Accessibility",
    "",
    ...components.map((component) => `- ${component.name}: ${component.accessibility}`),
  ];
  return lines.join("\n");
}

function document(name: CatalogName, components: Component[], icons: string[]) {
  const defs = new Set<string>();
  const definitions: Schema = {};
  for (const component of components) {
    const entry = component.a2ui;
    if (!entry || "omit" in entry) continue;
    definitions[component.name] = componentSchema(component, entry, defs);
  }
  // A2UI's definition of a catalog asks for these two unions, which a message's component and a
  // function call are checked against. These catalogs have no functions of their own: an agent
  // calls the basic catalog's, so the union of functions is empty, as A2UI writes it.
  const $defs: Schema = {
    anyComponent: {
      oneOf: Object.keys(definitions).map((component) => ({ $ref: `#/components/${component}` })),
      discriminator: { propertyName: "component" },
    },
    anyFunction: { not: {} },
  };
  if (defs.has("IconName")) {
    $defs.IconName = {
      type: "string",
      enum: icons,
      description: "The name of an icon of the design system.",
    };
  }
  if (defs.has("TreeNode")) {
    $defs.TreeNode = {
      type: "object",
      required: ["id", "label"],
      properties: {
        id: { type: "string" },
        label: { type: "string" },
        icon: { $ref: "#/$defs/IconName" },
        disabled: { type: "boolean" },
        children: { type: "array", items: { $ref: "#/$defs/TreeNode" } },
      },
      additionalProperties: false,
    };
  }
  if (defs.has("DateRange")) {
    $defs.DateRange = {
      type: "object",
      description: "Two days, written YYYY-MM-DD: the first and the last of a range.",
      properties: { start: { type: "string" }, end: { type: "string" } },
      required: ["start", "end"],
      additionalProperties: false,
    };
  }
  if (defs.has("NumberRange")) {
    $defs.NumberRange = {
      type: "object",
      description: "Two numbers: the lower and upper bounds of a range.",
      properties: { start: { type: "number" }, end: { type: "number" } },
      required: ["start", "end"],
      additionalProperties: false,
    };
  }
  const id = catalogId(name);
  return {
    $schema: JSON_SCHEMA,
    $id: id,
    protocolVersion: PROTOCOL_VERSION,
    title: CATALOGS[name].title,
    description: CATALOGS[name].description,
    catalogId: id,
    instructions: instructions(
      name,
      components.filter((component) => component.a2ui && !("omit" in component.a2ui)),
    ),
    components: definitions,
    $defs,
  };
}

// ----------------------------------------------------------------------------- TypeScript

/** The type a component receives for a prop once A2UI has resolved it. */
function resolved(prop: Prop, icon: string): string {
  switch (prop.type) {
    case "string":
    case "date":
    case "time":
    case "key":
      return "string";
    case "number":
      return "number";
    case "nullableNumber":
      return "number | null";
    case "boolean":
      return "boolean";
    case "numbers":
      return "number[]";
    case "strings":
      return "string[]";
    case "dateRange":
      return "{ start: string; end: string }";
    case "numberRange":
      return "{ start: number; end: number }";
    case "icon":
      return icon;
    case "child":
      return "string";
    case "children":
      return "ChildList";
    case "treeNodes":
      return "readonly CatalogTreeNode[]";
    case "action":
      return "() => Promise<void>";
    case "enum":
      return (prop.values ?? []).map((value) => JSON.stringify(value)).join(" | ");
    case "list":
      return `readonly ${resolvedObject(prop.item ?? {}, icon, "  ")}[]`;
    case "object":
      return resolvedObject(prop.props ?? {}, icon, "  ");
  }
}

/**
 * Every prop is optional, required or not: a value bound to a path the data model does not hold
 * yet resolves to nothing, and an implementation has to draw something then too.
 */
function resolvedObject(props: Record<string, Prop>, icon: string, indent: string) {
  const fields = Object.entries(props).map(
    ([name, prop]) => `${indent}  ${name}?: ${resolved(prop, icon)};`,
  );
  return `{\n${fields.join("\n")}\n${indent}}`;
}

const capitalized = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

function typeScript(
  byCatalog: Record<CatalogName, Component[]>,
  documents: Record<CatalogName, unknown>,
  icons: string[],
) {
  const out: string[] = [
    "// Generated by a2ui/catalog.ts from design/components.json. Do not edit.",
    "",
    "/** A catalog document, as A2UI's `Catalog.fromJson` reads it. */",
    "export type CatalogDocument = Record<string, unknown> & {",
    "  catalogId: string;",
    "  components: Record<string, unknown>;",
    "};",
    "",
    "/**",
    " * What a `children` prop resolves to: the IDs of its components, each with the path in the data",
    " * model it reads from when the list is a template over a list there.",
    " */",
    "export type ChildList = readonly (string | { id: string; basePath: string })[];",
    "",
    "export type CatalogTreeNode = { id: string; label: string; icon?: CatalogIcon; disabled?: boolean; children?: readonly CatalogTreeNode[] };",
    "",
    `/** The icons the catalogs name. */`,
    `export type CatalogIcon = ${icons.map((icon) => JSON.stringify(icon)).join(" | ")};`,
    "",
  ];
  for (const name of Object.keys(CATALOGS) as CatalogName[]) {
    out.push(
      `export const ${name.toUpperCase()}_CATALOG: CatalogDocument = ${JSON.stringify(documents[name], null, 2)};`,
      "",
    );
  }
  out.push(
    "/** The props of each component of the catalogs, as an implementation receives them. */",
    "export type ResolvedProps = {",
  );
  for (const component of Object.values(byCatalog).flat()) {
    const entry = component.a2ui;
    if (!entry || "omit" in entry) continue;
    const props: Record<string, Prop> = { ...entry.props };
    for (const [group, values] of Object.entries(component.options ?? {})) {
      if (!NAME_GROUPS.has(group)) props[group] = { type: "enum", values };
    }
    for (const flag of component.options?.flags ?? []) props[flag] = { type: "boolean" };
    const body = resolvedObject(props, "CatalogIcon", "  ").slice(0, -4);
    const extra: string[] = [];
    for (const value of boundOf(entry)) {
      const bound = props[value];
      if (!bound) throw new CatalogError(`${component.name}: no prop ${value}`);
      // A range has no empty form, as a text or a list has: a field that takes it away writes
      // nothing, which removes the path.
      const none = "clearable" in props && bound.type === "dateRange" ? " | undefined" : "";
      extra.push(
        `    set${capitalized(value)}: (value: ${resolved(bound, "CatalogIcon")}${none}) => void;`,
      );
    }
    if (entry.checks)
      extra.push("    isValid?: boolean;", "    validationErrors?: readonly string[];");
    out.push(
      `  ${component.name}: ${body}${extra.length > 0 ? `\n${extra.join("\n")}` : ""}\n  };`,
    );
  }
  out.push("};", "");
  // The values the contract gives, apart from the documents: what tells a project's own value
  // of an option from one of the contract's reads these, not a list of its own.
  out.push(
    "/** The values the contract gives each option of each component of the catalogs. */",
    "export const CONTRACT_OPTIONS = {",
  );
  for (const component of Object.values(byCatalog).flat()) {
    const entry = component.a2ui;
    if (!entry || "omit" in entry) continue;
    const groups = Object.entries(component.options ?? {}).filter(
      ([group]) => !NAME_GROUPS.has(group),
    );
    if (groups.length === 0) continue;
    const body = groups.map(([group, values]) => `${group}: ${JSON.stringify(values)}`).join(", ");
    out.push(`  ${component.name}: { ${body} },`);
  }
  out.push("} as const;", "");
  for (const name of Object.keys(CATALOGS) as CatalogName[]) {
    const names = byCatalog[name]
      .filter((component) => component.a2ui && !("omit" in component.a2ui))
      .map((component) => JSON.stringify(component.name));
    out.push(`export type ${capitalized(name)}Component = ${names.join(" | ") || "never"};`);
  }
  out.push("");
  return out.join("\n");
}

// ----------------------------------------------------------------------------- rules

/**
 * What `xds a2ui validate` holds a surface to beyond the catalogs' schemas, for every catalog at
 * once: a component's name is in one catalog only.
 */
function rules(components: Component[]) {
  const bound: Record<string, string[]> = {};
  const carried: Record<string, Record<string, string>> = {};
  const views: string[] = [];
  const byComponent: Record<string, Rule[]> = {};
  for (const component of components) {
    const entry = component.a2ui;
    if (!entry || "omit" in entry) continue;
    const changed = boundOf(entry).filter((prop) => !entry.shows?.includes(prop));
    if (changed.length > 0) bound[component.name] = changed;
    const written = Object.entries(entry.props).flatMap(([name, prop]) => {
      const value = carriedBy(entry, prop);
      return value === undefined ? [] : [[name, value] as const];
    });
    if (written.length > 0) carried[component.name] = Object.fromEntries(written);
    if (entry.view) views.push(component.name);
    if (entry.rules?.length) byComponent[component.name] = entry.rules;
  }
  return {
    $description:
      "What `xds a2ui validate` checks beyond the catalogs' schemas, written by a2ui/catalog.ts from the `a2ui` entries of design/components.json. `bound`: the props a person changes, which a component can write only to a path, apart from those an agent may give only to show a state. `carried`: the actions whose event has a value, by the prop whose path the component writes it to first. `views`: the components that open a view of their own. `rules`: what a component's purpose asks, as a check.",
    bound,
    carried,
    views,
    rules: byComponent,
  };
}

// ----------------------------------------------------------------------------- outputs

/** Which catalog a component belongs to: the one for every client, or for one input only. */
async function partition(root: string, components: Component[]) {
  type Input = "pointer" | "touch";
  const manifest = JSON.parse(await readFile(join(root, "template.json"), "utf8")) as {
    targets: { id: string; input: Input | Input[] }[];
  };
  // A client whose components take the form of the device (NSH) is designed for both inputs,
  // and has the components of each.
  const inputs = new Map(manifest.targets.map((target) => [target.id, [target.input].flat()]));
  const all = new Set(components.flatMap((component) => Object.keys(component.clients)));
  const byCatalog: Record<CatalogName, Component[]> = { core: [], pointer: [], touch: [] };
  for (const component of components) {
    const clients = Object.keys(component.clients);
    // The one input every client that has the component is designed for.
    const shared = (["pointer", "touch"] as const).filter((input) =>
      clients.every((client) => inputs.get(client)?.includes(input)),
    );
    const [input] = shared;
    if (clients.length === all.size) byCatalog.core.push(component);
    else if (shared.length === 1 && input) byCatalog[input].push(component);
    else
      throw new CatalogError(
        `design/components.json: ${component.name} is on some clients of both inputs, which no catalog describes`,
      );
  }
  return byCatalog;
}

/** The files to write: paths from the repository's root, and their contents. */
export async function a2uiOutputs(root: string): Promise<[path: string, content: string][]> {
  const contract = JSON.parse(await readFile(join(root, "design/components.json"), "utf8")) as {
    components: Component[];
  };
  for (const component of contract.components) {
    if (!component.a2ui)
      throw new CatalogError(
        `design/components.json: ${component.name} has no a2ui entry: give it props, or say in "omit" why an agent may not draw it`,
      );
    checkEntry(component, component.a2ui);
  }
  const icons = (await readdir(join(root, "design/icons")))
    .filter((file) => file.endsWith(".svg"))
    .map((file) => file.slice(0, -4))
    .sort();
  const byCatalog = await partition(root, contract.components);
  const documents = Object.fromEntries(
    (Object.keys(CATALOGS) as CatalogName[]).map((name) => [
      name,
      document(name, byCatalog[name], icons),
    ]),
  ) as Record<CatalogName, unknown>;
  return [
    ...(Object.keys(CATALOGS) as CatalogName[]).map(
      (name) =>
        [
          `a2ui/generated/v1/${CATALOGS[name].file}`,
          `${JSON.stringify(documents[name], null, 2)}\n`,
        ] as [string, string],
    ),
    ["a2ui/generated/v1/rules.json", `${JSON.stringify(rules(contract.components), null, 2)}\n`],
    ["packages/a2ui-react/src/generated/catalogs.ts", typeScript(byCatalog, documents, icons)],
    ...(await caseOutputs(root)),
    ...(await docOutputs(root, {
      contract: contract.components.map((component) => component.name),
      omitted: contract.components
        .filter((component) => component.a2ui && "omit" in component.a2ui)
        .map((component) => component.name),
      catalogs: documents as Record<CatalogName, { components: Record<string, unknown> }>,
      cases: await readCases(root),
    })),
  ];
}

export { CatalogError };
