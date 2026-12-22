<script module lang="ts">
  import type { MenubarBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { MenubarItem, MenubarMenu } from "@acme/ui-core";

  export type MenubarProps = MenubarBaseProps &
    RootProps & {
      onSelect?: (id: string) => void;
    };
</script>

<script lang="ts">
  import { classes, MENUBAR_PARTS, rootAttributes, rootPart } from "@acme/ui-core";

  let { label, menus, onSelect, class: className, style, ...rest }: MenubarProps = $props();

  let openMenuId = $state<string | null>(null);
  let rootEl = $state<HTMLDivElement | null>(null);

  $effect(() => {
    if (!openMenuId) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootEl?.contains(event.target as Node)) {
        openMenuId = null;
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        openMenuId = null;
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  });

  function handleTriggerKeyDown(event: KeyboardEvent, index: number) {
    if (menus.length === 0) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const delta = event.key === "ArrowRight" ? 1 : -1;
      const nextIndex = (index + delta + menus.length) % menus.length;
      const nextMenu = menus[nextIndex];
      const triggers = rootEl?.querySelectorAll<HTMLButtonElement>(`[data-menubar-trigger="true"]`);
      triggers?.[nextIndex]?.focus();
      if (openMenuId !== null && nextMenu) {
        openMenuId = nextMenu.id;
      }
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      const menu = menus[index];
      if (menu) openMenuId = menu.id;
    } else if (event.key === "Escape") {
      event.preventDefault();
      openMenuId = null;
    }
  }
</script>

<div
  {...rootAttributes(rest)}
  bind:this={rootEl}
  role="menubar"
  aria-label={label}
  class={classes(rootPart("Menubar"), className)}
  {style}
>
  {#each menus as menu, index (menu.id)}
    <div class={MENUBAR_PARTS.menuWrap}>
      <button
        type="button"
        role="menuitem"
        data-menubar-trigger="true"
        aria-haspopup="menu"
        aria-expanded={openMenuId === menu.id}
        class={MENUBAR_PARTS.trigger}
        onclick={() => {
          openMenuId = openMenuId === menu.id ? null : menu.id;
        }}
        onmouseenter={() => {
          if (openMenuId !== null && openMenuId !== menu.id) {
            openMenuId = menu.id;
          }
        }}
        onkeydown={(event) => handleTriggerKeyDown(event, index)}
      >
        {menu.label}
      </button>
      {#if openMenuId === menu.id}
        <div role="menu" aria-label={menu.label} class={MENUBAR_PARTS.popup}>
          {#each menu.items as item (item.id)}
            {#if item.separator}
              <hr class={MENUBAR_PARTS.separator} />
            {:else}
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled}
                data-danger={item.danger ? "true" : undefined}
                class={MENUBAR_PARTS.item}
                onclick={() => {
                  if (item.disabled) return;
                  onSelect?.(item.id);
                  openMenuId = null;
                }}
              >
                <span class={MENUBAR_PARTS.itemLabel}>{item.label}</span>
                {#if item.shortcut}
                  <span class={MENUBAR_PARTS.shortcut}>{item.shortcut}</span>
                {/if}
              </button>
            {/if}
          {/each}
        </div>
      {/if}
    </div>
  {/each}
</div>
