/**
 * What every web component puts on its root element, beside the app's class and style: an `id`,
 * and `data-*` attributes, such as the `data-testid` a test finds it by. The root is the
 * component's outermost element, or the surface of an overlay: the panel of a Dialog, a Menu, a
 * Tooltip or a Toast.
 */
export type RootAttributes = {
  id?: string | undefined;
} & {
  [name: `data-${string}`]: string | number | boolean | undefined;
};

/** The `id` and `data-*` attributes among a component's props, to spread on its root element. */
export function rootAttributes(props: object): RootAttributes {
  const attributes: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(props)) {
    if (name === "id" || name.startsWith("data-")) attributes[name] = value;
  }
  return attributes as RootAttributes;
}

/**
 * Whether a component is controlled: whether the app gives it the prop that holds its state,
 * even as `undefined`. A component left without it keeps its own state, from its default, and
 * still reports each change.
 */
export function isControlled(props: object, name: string): boolean {
  // `in`, which a framework's proxy of the props answers, as Svelte's does.
  return name in props;
}

/**
 * Calls `reset` each time the form that `element` is in is reset, once the form has put its
 * fields back to their defaults: the event comes before it does. A control that keeps its own
 * value sets it back to its default there, as the native field has. Returns what stops it.
 */
export function onFormReset(element: Element | null | undefined, reset: () => void): () => void {
  const form = element?.closest("form");
  if (!form) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listener = () => {
    timer = setTimeout(reset);
  };
  form.addEventListener("reset", listener);
  return () => {
    form.removeEventListener("reset", listener);
    clearTimeout(timer);
  };
}
