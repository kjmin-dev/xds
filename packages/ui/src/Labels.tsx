import {
  type ComponentLabels,
  DEFAULT_LABELS,
  directionForLocale,
  resolveProvidedLabels,
} from "@acme/ui-core";
import { createContext, type ReactNode, useContext, useMemo } from "react";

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

export type LabelsProps = {
  /** Optional BCP-47 locale tag (such as `"ko"`, `"ja"`, or `"ar"`) selecting a built-in label preset. */
  locale?: string;
  /** When true and `locale` is set, applies `dir="ltr" | "rtl"` for that locale to the subtree. */
  applyDirection?: boolean;
  /** The labels the components give their own parts, by key: `{ dismiss: "닫기" }`. */
  value?: Partial<ComponentLabels>;
  children: ReactNode;
};

const LabelsContext = createContext<ComponentLabels>(DEFAULT_LABELS);

/**
 * Gives the components inside it the names of their own parts in the app's language: a banner's
 * dismiss control, a search field's clear control, a calendar's month buttons. A label passed to
 * a component wins. A Labels inside another keeps the outer one's labels (or switches to `locale`
 * when given) and replaces those `value` names.
 */
export function Labels({ locale, applyDirection = false, value, children }: LabelsProps) {
  const outer = useContext(LabelsContext);
  // An app usually writes `value` inline, a new object on every render: compared by the text it
  // holds, it does not hand every component inside a new context value each time.
  const key = JSON.stringify(value ?? null);
  const merged = useMemo(
    () =>
      resolveProvidedLabels(
        outer,
        locale,
        (JSON.parse(key) as Partial<ComponentLabels> | null) ?? undefined,
      ),
    [outer, locale, key],
  );
  const content =
    applyDirection && locale !== undefined ? (
      <div dir={directionForLocale(locale)} style={{ display: "contents" }}>
        {children}
      </div>
    ) : (
      children
    );
  return <LabelsContext value={merged}>{content}</LabelsContext>;
}

/** The labels the closest Labels gives, or the English ones. */
export function useLabels(): ComponentLabels {
  return useContext(LabelsContext);
}
