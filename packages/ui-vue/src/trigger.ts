// Menu and Tooltip take the control that opens them in a slot, as every web library takes it
// as an element: `<Menu><template #trigger><Button>Actions</Button></template></Menu>`,
// `<Tooltip label="Search"><IconButton /></Tooltip>`. The overlay's machine has props for that
// control (its id, aria and event handlers), and they reach the Button or IconButton through
// provide and inject, so an app never wires them up itself.
//
// The overlay injects its own `mergeProps` function alongside the props so non-overlay controls
// like Button and IconButton do not depend on Zag when rendered outside an overlay.

import {
  computed,
  type ComputedRef,
  defineComponent,
  type InjectionKey,
  inject,
  mergeProps as vueMergeProps,
  type PropType,
  provide,
} from "vue";

/** The props an overlay's machine has for the control that opens it. */
export type TriggerProps = Record<string, unknown>;

/** Framework/overlay-supplied merger that composes handlers, classes, styles, and Zag attributes. */
export type TriggerMerge = (...sets: readonly (TriggerProps | undefined)[]) => TriggerProps;

/** Trigger props together with the merger supplied by the enclosing overlay. */
export type TriggerBinding = {
  readonly props: TriggerProps;
  readonly merge: TriggerMerge;
};

const TRIGGER: InjectionKey<ComputedRef<TriggerBinding | null>> = Symbol("trigger");

/**
 * Gives what is in its slot the trigger props of an overlay, joined with those of any overlay
 * around it: a Tooltip around a Menu's button gives the button both sets, and the handlers of
 * both run. With `null` it gives none, around what an overlay shows: nothing inside opens an
 * overlay from a control outside it. Not exported from the package: only this package's
 * overlays use it.
 */
export const TriggerScope = defineComponent({
  props: {
    trigger: { type: Object as PropType<TriggerProps | null>, default: null },
    merge: { type: Function as PropType<TriggerMerge | undefined>, default: undefined },
  },
  setup(props, { slots }) {
    const outer = inject(TRIGGER, null);
    provide(
      TRIGGER,
      computed<TriggerBinding | null>(() => {
        if (props.trigger === null) return null;
        const merge = props.merge ?? outer?.value?.merge ?? (vueMergeProps as TriggerMerge);
        const outerProps = outer?.value?.props;
        return {
          props: outerProps ? merge(outerProps, props.trigger) : props.trigger,
          merge,
        };
      }),
    );
    return () => slots.default?.();
  },
});

/**
 * For a control that can open an overlay: its own props, after those of the overlays it opens.
 * Its own attributes win, its own handlers run first, and its class is added to theirs, so the
 * own class must be a string. While `inert` is true, as for a loading button, the overlays get
 * none of its events and so do not open. Bind the result on the element.
 */
export function useTrigger<T extends object>(
  own: () => T,
  inert: () => boolean = () => false,
): ComputedRef<T> {
  const trigger = inject(TRIGGER, null);
  return computed(() => {
    const binding = trigger?.value;
    if (!binding) return own();
    const overlays = inert()
      ? Object.fromEntries(Object.entries(binding.props).filter(([key]) => !key.startsWith("on")))
      : binding.props;
    return binding.merge(overlays, own() as TriggerProps) as T;
  });
}

/**
 * A trigger's own props with the app's attributes, which a Button or IconButton binds itself
 * rather than letting them fall through, since a fallen-through `id` would replace the one the
 * overlay gives its trigger, which the overlay's other parts refer to. The app's class, style,
 * listeners and `data-*` attributes reach the button as they fall through elsewhere.
 */
export function withAttributes(own: object, attributes: Record<string, unknown>): TriggerProps {
  const merged = vueMergeProps(own as TriggerProps, attributes) as TriggerProps;
  const overlay = (own as TriggerProps).id;
  if (overlay !== undefined) merged.id = overlay;
  return merged;
}
