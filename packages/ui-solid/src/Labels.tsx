import {
  type ComponentLabels,
  DEFAULT_LABELS,
  directionForLocale,
  resolveProvidedLabels,
} from "@acme/ui-core";
import { type Accessor, createContext, createMemo, type Element, useContext } from "solid-js";

export {
  type ComponentLabels,
  directionForLocale,
  LABEL_LOCALES,
  type LabelLocale,
  LABELS_BY_LOCALE,
  LOCALE_DIRECTION,
  type LocaleDirection,
  labelsForLocale,
  resolveLabelLocale,
} from "@acme/ui-core";

const LabelsContext = createContext<Accessor<ComponentLabels>>(() => DEFAULT_LABELS);

export type LabelsProps = {
  /** Optional BCP-47 locale tag (such as `"ko"`, `"ja"`, or `"ar"`) selecting a built-in label preset. */
  locale?: string;
  /** When true and `locale` is set, applies `dir="ltr" | "rtl"` for that locale to the subtree. */
  applyDirection?: boolean;
  /** The labels the components give their own parts, by key: `{ dismiss: "닫기" }`. */
  value?: Partial<ComponentLabels>;
  children: Element;
};

/**
 * Gives the components inside it the names of their own parts in the app's language: a banner's
 * dismiss control, a search field's clear control, a calendar's month buttons. A label passed to
 * a component wins. A Labels inside another keeps the outer one's labels (or switches to `locale`
 * when given) and replaces those `value` names; a change of `locale` or `value` reaches every
 * component inside.
 */
export function Labels(props: LabelsProps) {
  const outer = useContext(LabelsContext);
  const merged = createMemo(() => resolveProvidedLabels(outer(), props.locale, props.value));
  return (
    <LabelsContext value={merged}>
      {props.applyDirection && props.locale !== undefined ? (
        <div dir={directionForLocale(props.locale)} style={{ display: "contents" }}>
          {props.children}
        </div>
      ) : (
        props.children
      )}
    </LabelsContext>
  );
}

/** The labels the closest Labels gives, read where a label is read so that a change updates it. */
export function useLabels(): Accessor<ComponentLabels> {
  return useContext(LabelsContext);
}
