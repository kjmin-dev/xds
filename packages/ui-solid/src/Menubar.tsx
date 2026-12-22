import { classes, MENUBAR_PARTS, type MenubarBaseProps, rootPart } from "@acme/ui-core";
import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { type RootProps, rootAttributes } from "./root.ts";

export type { MenubarItem, MenubarMenu } from "@acme/ui-core";

export type MenubarProps = MenubarBaseProps &
  RootProps & {
    onSelect?: (id: string) => void;
  };

const ROOT = rootPart("Menubar");

export function Menubar(props: MenubarProps) {
  const [openMenuId, setOpenMenuId] = createSignal<string | null>(null);
  let rootEl: HTMLDivElement | undefined;

  createEffect(
    () => openMenuId(),
    (currentOpen) => {
      if (!currentOpen) return;
      const onPointerDown = (event: PointerEvent) => {
        if (!rootEl?.contains(event.target as Node)) {
          setOpenMenuId(null);
        }
      };
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.preventDefault();
          setOpenMenuId(null);
        }
      };
      window.addEventListener("pointerdown", onPointerDown);
      window.addEventListener("keydown", onKeyDown);
      onCleanup(() => {
        window.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("keydown", onKeyDown);
      });
    },
  );

  const handleTriggerKeyDown = (event: KeyboardEvent, index: number) => {
    if (props.menus.length === 0) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const delta = event.key === "ArrowRight" ? 1 : -1;
      const nextIndex = (index + delta + props.menus.length) % props.menus.length;
      const nextMenu = props.menus[nextIndex];
      const triggers = rootEl?.querySelectorAll<HTMLButtonElement>(`[data-menubar-trigger="true"]`);
      triggers?.[nextIndex]?.focus();
      if (openMenuId() !== null && nextMenu) {
        setOpenMenuId(nextMenu.id);
      }
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      const menu = props.menus[index];
      if (menu) setOpenMenuId(menu.id);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpenMenuId(null);
    }
  };

  return (
    <div
      {...rootAttributes(props)}
      ref={(el) => {
        rootEl = el;
      }}
      role="menubar"
      aria-label={props.label}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      <For each={props.menus}>
        {(menu, index) => {
          const isOpen = () => openMenuId() === menu.id;
          return (
            <div class={MENUBAR_PARTS.menuWrap}>
              <button
                type="button"
                role="menuitem"
                data-menubar-trigger="true"
                aria-haspopup="menu"
                aria-expanded={isOpen() ? "true" : "false"}
                class={MENUBAR_PARTS.trigger}
                onClick={() => setOpenMenuId(isOpen() ? null : menu.id)}
                onMouseEnter={() => {
                  if (openMenuId() !== null && openMenuId() !== menu.id) {
                    setOpenMenuId(menu.id);
                  }
                }}
                onKeyDown={(event) => handleTriggerKeyDown(event, index())}
              >
                {menu.label}
              </button>
              <Show when={isOpen()}>
                <div role="menu" aria-label={menu.label} class={MENUBAR_PARTS.popup}>
                  <For each={menu.items}>
                    {(item) => (
                      <Show
                        when={!item.separator}
                        fallback={<hr class={MENUBAR_PARTS.separator} />}
                      >
                        <button
                          type="button"
                          role="menuitem"
                          disabled={item.disabled}
                          data-danger={item.danger ? "true" : undefined}
                          class={MENUBAR_PARTS.item}
                          onClick={() => {
                            if (item.disabled) return;
                            props.onSelect?.(item.id);
                            setOpenMenuId(null);
                          }}
                        >
                          <span class={MENUBAR_PARTS.itemLabel}>{item.label}</span>
                          <Show when={item.shortcut}>
                            {(sc) => <span class={MENUBAR_PARTS.shortcut}>{sc()}</span>}
                          </Show>
                        </button>
                      </Show>
                    )}
                  </For>
                </div>
              </Show>
            </div>
          );
        }}
      </For>
    </div>
  );
}
