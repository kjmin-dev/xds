<!--
  @component
  The menus of an application, side by side. The bar is one stop of the Tab key; the arrow keys
  move across the names and, in an open menu, to the neighboring one. While a menu is open the
  pointer opens the one whose name it is over.
-->
<script module lang="ts">
  import type { MenubarBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { MenubarItem, MenubarMenu } from "@acme/ui-core";

  export type MenubarProps = MenubarBaseProps &
    RootProps & {
      /** Called with the id of the item that is chosen. */
      onSelect?: (id: string) => void;
    };
</script>

<script lang="ts">
  import { space } from "@acme/tokens";
  import {
    classes,
    clickMenubarName,
    createItemPropsCache,
    enterMenubarName,
    leaveEscapeToFields,
    MENUBAR_PARTS,
    type MenubarMenu,
    menubarItemClass,
    menubarTabStop,
    moveMenubarMenu,
    moveMenubarName,
    openMenubarMenu,
    pressMenubarName,
    readCssPx,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import * as menu from "@zag-js/menu";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import Portal from "./Portal.svelte";
  import { createPresence } from "./presence.svelte.ts";
  import { resetTrigger, type TriggerProps } from "./trigger.svelte.ts";

  let { label, menus, onSelect, class: className, style, ...rest }: MenubarProps = $props();

  const id = $props.id();
  const service = useMachine(menu.machine, () => ({
    id,
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
    },
    onSelect: (details: menu.SelectionDetails) => onSelect?.(details.value),
    onEscapeKeyDown: leaveEscapeToFields,
    // The arrow keys go round from the last item to the first, as in a native menu.
    loopFocus: true,
  }));
  const api = $derived(menu.connect(service, normalizeProps));
  let focused = $state<string>();
  const tabStop = $derived(menubarTabStop(menus, focused));
  const opened = $derived(openMenubarMenu(menus, api.triggerValue));
  let popup = $state<HTMLDivElement>();
  const present = createPresence(
    () => api.open,
    () => [popup],
  );

  // Whether the last press on a name opened its menu, which its click must then leave open.
  let pressOpened = false;
  const nameProps = (each: MenubarMenu) => {
    // Zag's handler for a press is left out: it keeps the press from focusing the name, and the
    // focus that comes back to it as the menu closes would then show the keyboard's ring.
    const { onpointerdown: _onPointerDown, ...trigger } = api.getTriggerProps({
      value: each.id,
    }) as TriggerProps;
    return mergeProps(trigger, {
      onfocus: () => (focused = each.id),
      onpointerenter: (event: PointerEvent) => enterMenubarName(event, api, each),
      onpointerdown: (event: PointerEvent & { currentTarget: HTMLElement }) => {
        pressOpened = pressMenubarName(event, api, each);
      },
      onclick: (event: MouseEvent) => {
        clickMenubarName(event, api, each, pressOpened);
        pressOpened = false;
      },
      onkeydown: (event: KeyboardEvent) => moveMenubarName(event),
    });
  };
  const content = $derived(
    mergeProps(api.getContentProps(), {
      // This handler runs before Zag's.
      onkeydown: (event: KeyboardEvent) => moveMenubarMenu(event, api, menus),
    }),
  );
  const keep = createItemPropsCache();
  // Nothing inside opens an overlay from a control outside it.
  resetTrigger();
</script>

<div
  {...rootAttributes(rest)}
  role="menubar"
  aria-label={label}
  class={classes(rootPart("Menubar"), className)}
  {style}
>
  {#each menus as each (each.id)}
    <button
      {...nameProps(each)}
      type="button"
      role="menuitem"
      tabindex={each.id === tabStop ? 0 : -1}
      class={MENUBAR_PARTS.trigger}
    >
      {each.label}
    </button>
  {/each}
  {#if present() && opened}
    <Portal>
      <div {...api.getPositionerProps()} class={MENUBAR_PARTS.positioner}>
        <!-- Shown through its exit animation; Zag would hide it as it closes. -->
        <div {...content} bind:this={popup} hidden={false} class={MENUBAR_PARTS.popup}>
          {#each opened.items as item (`${opened.id}:${item.id}`)}
            {#if item.separator}
              <div {...api.getSeparatorProps()} class={MENUBAR_PARTS.separator}></div>
            {:else}
              <div
                {...keep(
                  `${opened.id}:${item.id}`,
                  api.getItemProps({ value: item.id, disabled: item.disabled }),
                )}
                class={menubarItemClass(item.danger)}
              >
                <span class={MENUBAR_PARTS.itemLabel}>{item.label}</span>
                {#if item.shortcut}<kbd class={MENUBAR_PARTS.shortcut}>{item.shortcut}</kbd>{/if}
              </div>
            {/if}
          {/each}
        </div>
      </div>
    </Portal>
  {/if}
</div>
