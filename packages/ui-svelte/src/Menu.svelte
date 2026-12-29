<!--
  @component
  A list of actions that opens from a control. Choosing an item calls its `onSelect` and closes
  the menu; a press outside or Escape closes it too, and focus goes back to the trigger.

  The trigger reports that it opens a menu and whether the menu is open. The arrow keys move the
  highlight and Enter chooses. An item with `items` opens them in a menu beside its row.
-->
<script module lang="ts">
  import type { MenuBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export type { MenuItem } from "@acme/ui-core";

  /** Its root is the menu, while it is open, not its trigger. */
  export type MenuProps = MenuBaseProps &
    RootProps & {
      /** The control that opens the menu: a Button or an IconButton. */
      trigger: Snippet;
    };
</script>

<script lang="ts">
  import { space } from "@acme/tokens";
  import {
    chooseMenuItem,
    classes,
    contextMenuKey,
    contextRegionPress,
    firstMenuValue,
    keepListKeys,
    layoutRect,
    leaveEscapeToFields,
    menuDirection,
    opensOnPress,
    pageDirection,
    readCssPx,
    rootAttributes,
    underlayLayerStyle,
  } from "@acme/ui-core";
  import * as menu from "@zag-js/menu";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import MenuRows from "./MenuRows.svelte";
  import { modalPopover } from "./modal-popover.svelte.ts";
  import Portal from "./Portal.svelte";
  import { createPresence } from "./presence.svelte.ts";
  import { provideTrigger, type TriggerProps } from "./trigger.svelte.ts";

  let {
    label,
    items,
    triggerMode,
    align = "start",
    trigger,
    class: className,
    style,
    ...rest
  }: MenuProps = $props();

  const id = $props.id();
  let dir = $state(pageDirection());
  const service = useMachine(menu.machine, () => ({
    id,
    dir,
    // The app's id names the menu, and the trigger's aria-controls points there.
    ids: { content: rest.id, contextTrigger: `${id}:context` },
    finalFocusEl: () =>
      triggerMode === "context" ? document.getElementById(`${id}:context`) : null,
    "aria-label": label,
    positioning: {
      placement: `bottom-${align}` as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      getAnchorRect: (anchor) => (anchor instanceof HTMLElement ? layoutRect(anchor) : null),
    },
    onOpenChange: ({ open }: menu.OpenChangeDetails) => {
      if (open) dir = menuDirection(id);
    },
    onSelect: ({ value }: menu.SelectionDetails) => chooseMenuItem(items, value),
    dismissable: leaveEscapeToFields,
    // The arrow keys go round from the last item to the first, as in a native menu.
    loopFocus: true,
  }));
  const api = $derived(menu.connect(service, normalizeProps));
  // Whether the last press on the trigger opened the menu, which its click must then not do.
  let pressOpened = false;
  provideTrigger(() => {
    if (triggerMode === "context") return {};
    // The trigger keeps the page's own direction: `dir` is of when the menu last opened.
    const { dir: _dir, ...triggerProps } = api.getTriggerProps() as TriggerProps;
    return mergeProps(triggerProps, {
      // Added to the control's own class; the trigger looks pressed while its menu is open.
      class: "acme-menu__trigger",
      // A mouse opens the menu as its button goes down; touch and pen open it on the click, as
      // Zag does.
      onpointerdown: (event: PointerEvent & { currentTarget: HTMLElement }) => {
        pressOpened = opensOnPress(event) && !api.open;
        if (pressOpened) api.setOpen(true);
      },
      onclick: (event: MouseEvent) => {
        // A click with no pointer behind it comes from a screen reader or a script.
        const pointer = event.detail !== 0;
        // The press opened the menu already. This handler runs before Zag's, which skips a
        // handled click. Not told by the click's pointer type: a browser may send the click as
        // a plain mouse event.
        if (pressOpened && pointer) {
          pressOpened = false;
          event.preventDefault();
          return;
        }
        if (pointer) return;
        // After the machine has opened the menu.
        requestAnimationFrame(() => {
          if (!api.open) return;
          const first = firstMenuValue(id, items);
          if (first !== undefined) api.setHighlightedValue(first);
        });
      },
    });
  }, mergeProps);
  const region = $derived.by(() => {
    // Zag's style for the region is left out: it keeps a mouse from selecting the region's text,
    // for the sake of a long press, which the stylesheet sees to for a finger alone. In the
    // browser Zag gives the style as an attachment, under a symbol, which is the only one of
    // these props: the entries are those under names.
    const named = Object.entries(api.getContextTriggerProps()).filter(
      ([key]) => key !== "style" && key !== "dir",
    );
    return mergeProps(Object.fromEntries(named), {
      class: "acme-menu__region",
      onpointerdown: contextRegionPress,
      onkeydown: (event: KeyboardEvent) => contextMenuKey(event, align),
    });
  });
  let positioner = $state<HTMLDivElement>();
  let surface = $state<HTMLDivElement>();
  let list = $state<HTMLDivElement>();
  modalPopover(
    () => api.open,
    () => positioner,
  );
  const present = createPresence(
    () => api.open,
    () => [surface],
  );
  const content = $derived(
    mergeProps(api.getContentProps(), {
      ...rootAttributes(rest),
      class: classes("acme-menu", className),
      style,
      // This handler runs before Zag's.
      onkeydown: (event: KeyboardEvent) =>
        keepListKeys(event, list, ".acme-menu__item:not([data-disabled])", (value) =>
          api.setHighlightedValue(value),
        ),
    }),
  );
</script>

{#if triggerMode === "context"}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (the context region receives keyboard menu requests) -->
  <div
    {...region}
    role="group"
    aria-label={label}
    aria-keyshortcuts="Shift+F10 ContextMenu"
    tabindex="0"
  >
    {@render trigger()}
  </div>
{:else}
  {@render trigger()}
{/if}
{#if present()}
  <Portal>
    {#if api.open}
      <!-- Takes a press outside, which then only closes the menu. The focus stays in the menu until
       the menu hands it back to the trigger. -->
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        class="acme-menu__underlay"
        style:--layer-index={underlayLayerStyle(api.getPositionerProps().style)?.["--layer-index"]}
        onmousedown={(event) => event.preventDefault()}
      ></div>
    {/if}
    <div {...api.getPositionerProps()} bind:this={positioner} class="acme-menu__positioner">
      <!-- Shown until its exit animation ends; Zag would hide it as it closes. -->
      <div {...content} bind:this={surface} hidden={false}>
        <div {...api.getListProps()} bind:this={list} class="acme-menu__list">
          <MenuRows {id} {items} {service} />
        </div>
      </div>
    </div>
  </Portal>
{/if}
