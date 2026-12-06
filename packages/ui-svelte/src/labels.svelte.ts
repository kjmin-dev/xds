// The labels that a Labels provider gives the components inside it, in the app's language. They
// reach a component through context, so that a provider far up the tree applies without each
// screen passing them along, and each provider merges its own over the ones around it.

import { type ComponentLabels, DEFAULT_LABELS, resolveProvidedLabels } from "@acme/ui-core";
import { createContext } from "svelte";

type Labels = () => ComponentLabels;

// Not exported from the package: apps give labels with the Labels component.
const [getLabels, setLabels, hasLabels] = createContext<Labels>();

/**
 * For Labels: gives the components inside it the labels around it (or the `locale` preset when
 * given), with those of `own` replaced. Call it while the component is set up.
 */
export function provideLabels(
  own: () => Partial<ComponentLabels> | undefined,
  locale?: () => string | undefined,
): void {
  const outer = hasLabels() ? getLabels() : undefined;
  const merged = $derived(resolveProvidedLabels(outer?.(), locale?.(), own()));
  setLabels(() => merged);
}

/**
 * For a component with labels of its own: the labels of the closest Labels, or the English ones.
 * Call it while the component is set up; the result follows the providers' values.
 */
export function useLabels(): Labels {
  const labels = hasLabels() ? getLabels() : undefined;
  return () => labels?.() ?? DEFAULT_LABELS;
}
