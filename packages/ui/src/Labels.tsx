import { type ComponentLabels, DEFAULT_LABELS, mergeLabels } from "@acme/ui-core";
import { createContext, type ReactNode, useContext, useMemo } from "react";

export type { ComponentLabels } from "@acme/ui-core";

export type LabelsProps = {
  /** The labels the components give their own parts, by key: `{ dismiss: "닫기" }`. */
  value: Partial<ComponentLabels>;
  children: ReactNode;
};

const LabelsContext = createContext<ComponentLabels>(DEFAULT_LABELS);

/**
 * Gives the components inside it the names of their own parts in the app's language: a banner's
 * dismiss control, a search field's clear control, a calendar's month buttons. A label passed to
 * a component wins. A Labels inside another keeps the outer one's labels and replaces those it
 * names.
 */
export function Labels({ value, children }: LabelsProps) {
  const outer = useContext(LabelsContext);
  // An app usually writes `value` inline, a new object on every render: compared by the text it
  // holds, it does not hand every component inside a new context value each time.
  const key = JSON.stringify(value);
  const merged = useMemo(
    () => mergeLabels(outer, JSON.parse(key) as Partial<ComponentLabels>),
    [outer, key],
  );
  return <LabelsContext value={merged}>{children}</LabelsContext>;
}

/** The labels the closest Labels gives, or the English ones. */
export function useLabels(): ComponentLabels {
  return useContext(LabelsContext);
}
