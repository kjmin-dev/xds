// The labels that a Labels provider gives the components inside it, in the app's language. They
// go down through provide and inject as a computed, so a component draws again when a provider
// around it changes.

import { type ComponentLabels, DEFAULT_LABELS, resolveProvidedLabels } from "@acme/ui-core";
import { computed, type ComputedRef, type InjectionKey, inject, provide } from "vue";

const LABELS: InjectionKey<ComputedRef<ComponentLabels>> = Symbol("labels");

/**
 * Gives the components under the caller `value` (and optional `locale` preset), over the labels of
 * the providers around it: it replaces only the labels it names. Only for Labels: the index does
 * not export it.
 */
export function provideLabels(
  value: () => Partial<ComponentLabels> | undefined,
  locale?: () => string | undefined,
): void {
  // Inject reads the providers above the caller, not what the caller provides itself.
  const outer = inject(LABELS, null);
  provide(
    LABELS,
    computed(() => resolveProvidedLabels(outer?.value, locale?.(), value())),
  );
}

/** The labels the closest Labels gives, or the English ones. */
export function useLabels(): ComputedRef<ComponentLabels> {
  return inject(
    LABELS,
    computed(() => DEFAULT_LABELS),
    false,
  );
}
