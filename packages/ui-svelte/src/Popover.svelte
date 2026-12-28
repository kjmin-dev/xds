<!--
  @component
  A surface that opens beside the control that opens it, for details or a short task that do not
  need the whole screen: a press outside, Escape or its close button closes it, and the focus goes
  back to the trigger. It is a dialog named by its title, and not modal: the page stays as it is
  behind it. Without `open` it keeps its own, from `defaultOpen`.
-->
<script module lang="ts">
  import type { PopoverBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  /** Its root is the surface, while it is open, not its trigger. */
  export type PopoverProps = PopoverBaseProps &
    RootProps & {
      /** The control that opens it: a Button or an IconButton. */
      trigger: Snippet;
      /** Called with whether it is open, as it opens and closes. */
      onOpenChange?: (open: boolean) => void;
      /** What it holds: a few lines of text, a short form, actions. */
      children?: Snippet;
    };
</script>

<script lang="ts">
  import { space } from "@acme/tokens";
  import { focusOnOpen, leaveEscapeToFields, POPOVER_PARTS, readCssPx } from "@acme/ui-core";
  import * as popover from "@zag-js/popover";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import { controllable } from "./controllable.svelte.ts";
  import PopoverSurface from "./PopoverSurface.svelte";
  import { provideTrigger, type TriggerProps } from "./trigger.svelte.ts";

  // `open` stays in the rest, where whether it is given at all can be asked.
  let {
    title,
    placement,
    closeLabel,
    defaultOpen,
    onOpenChange,
    trigger,
    children,
    class: className,
    style,
    ...rest
  }: PopoverProps = $props();

  const control = controllable<boolean | undefined, boolean>(
    () => rest,
    "open",
    () => rest.open,
    () => defaultOpen ?? false,
    () => onOpenChange,
  );
  const id = $props.id();
  let content = $state<HTMLElement>();
  const service = useMachine(popover.machine, () => ({
    id,
    // The app's id names the surface, and the trigger's aria-controls points there.
    ids: rest.id === undefined ? undefined : { content: rest.id },
    open: control.current ?? false,
    onOpenChange: (details: popover.OpenChangeDetails) => control.set(details.open),
    positioning: {
      placement: placement ?? "bottom",
      gutter: readCssPx(null, "--acme-space-1", space[1]),
    },
    onEscapeKeyDown: leaveEscapeToFields,
    // The surface itself rather than its first control: a screen reader then reads the title
    // first, and the close button is the next stop.
    initialFocusEl: () => focusOnOpen(content),
  }));
  const api = $derived(popover.connect(service, normalizeProps));
  // Added to the control's own class; the trigger looks pressed while it is open.
  provideTrigger(
    () => mergeProps(api.getTriggerProps(), { class: POPOVER_PARTS.trigger }) as TriggerProps,
    mergeProps,
  );
  // What the app gives the root, without `open`, which is the machine's.
  const { open: _open, ...attributes } = $derived(rest);
</script>

{@render trigger()}
<PopoverSurface
  api={() => api}
  {title}
  {closeLabel}
  class={className}
  {style}
  {attributes}
  {children}
  bind:content
/>
