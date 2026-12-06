// The names the components give their own parts, in the app's language: a sheet's close button,
// a top bar's back button, a banner's dismiss button. The web libraries', Compose's, Flutter's
// and GPUI's `Labels` take the same keys, with the same English defaults.

import { createContext, createElement, type ReactNode, useContext, useMemo } from "react";
import { View } from "react-native";
import {
  type ComponentLabels,
  DEFAULT_LABELS,
  directionForLocale,
  LABEL_LOCALES,
  type LabelLocale,
  LABELS_BY_LOCALE,
  LOCALE_DIRECTION,
  type LocaleDirection,
  labelsForLocale,
  mergeLabels,
  resolvedLabelDirection,
  resolveLabelLocale,
} from "./labels-core.ts";

export {
  type ComponentLabels,
  DEFAULT_LABELS,
  directionForLocale,
  LABEL_LOCALES,
  type LabelLocale,
  LABELS_BY_LOCALE,
  LOCALE_DIRECTION,
  type LocaleDirection,
  labelsForLocale,
  mergeLabels,
  resolvedLabelDirection,
  resolveLabelLocale,
};

const LabelsContext = createContext<ComponentLabels>(DEFAULT_LABELS);

/**
 * Gives the components inside it the names of their own parts: `<Labels locale="ko" value={{
 * back: "이전" }}>`. A label passed to a component wins. One inside another replaces only the
 * labels it names (or switches to `locale` when given). When `applyDirection` is true alongside
 * `locale`, wraps children in a Yoga container with `direction: "ltr" | "rtl"` for that locale.
 */
export function Labels({
  locale,
  applyDirection = false,
  value,
  children,
}: {
  locale?: string;
  applyDirection?: boolean;
  value?: Partial<ComponentLabels>;
  children?: ReactNode;
}) {
  const outer = useContext(LabelsContext);
  // An app usually writes `value` inline, a new object on every render: compared by the text it
  // holds, it does not hand every component inside a new context value each time.
  const key = JSON.stringify(value ?? null);
  const merged = useMemo(() => {
    const base = locale !== undefined ? labelsForLocale(locale) : outer;
    return mergeLabels(base, (JSON.parse(key) as Partial<ComponentLabels> | null) ?? undefined);
  }, [outer, locale, key]);
  const direction = resolvedLabelDirection(locale, applyDirection);
  const content = direction
    ? createElement(View, { style: { direction } }, children)
    : children;
  return createElement(LabelsContext, { value: merged }, content);
}

/** The labels the closest `Labels` gives, or the English ones. */
export function useLabels(): ComponentLabels {
  return useContext(LabelsContext);
}
