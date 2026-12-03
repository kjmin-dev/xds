import { type ComponentLabels, DEFAULT_LABELS, mergeLabels } from "@acme/ui-core";
import { type Accessor, createContext, createMemo, type Element, useContext } from "solid-js";

export type { ComponentLabels } from "@acme/ui-core";

const LabelsContext = createContext<Accessor<ComponentLabels>>(() => DEFAULT_LABELS);

export type LabelsProps = {
  /** The labels the components give their own parts, by key: `{ dismiss: "닫기" }`. */
  value: Partial<ComponentLabels>;
  children: Element;
};

/**
 * Gives the components inside it the names of their own parts in the app's language: a banner's
 * dismiss control, a search field's clear control, a calendar's month buttons. A label passed to
 * a component wins. A Labels inside another keeps the outer one's labels and replaces those it
 * names; a change of `value` reaches every component inside.
 */
export function Labels(props: LabelsProps) {
  const outer = useContext(LabelsContext);
  const merged = createMemo(() => mergeLabels(outer(), props.value));
  return <LabelsContext value={merged}>{props.children}</LabelsContext>;
}

/** The labels the closest Labels gives, read where a label is read so that a change updates it. */
export function useLabels(): Accessor<ComponentLabels> {
  return useContext(LabelsContext);
}
