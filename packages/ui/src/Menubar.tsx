import {
  classes,
  MENUBAR_PARTS,
  type MenubarBaseProps,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { RootProps } from "./root.ts";

export type { MenubarItem, MenubarMenu } from "@acme/ui-core";

export type MenubarProps = MenubarBaseProps &
  RootProps & {
    onSelect?: (id: string) => void;
  };

/** Desktop application horizontal menu bar with top-level menus, keyboard traversal, and item selection. */
export function Menubar(props: MenubarProps) {
  const { label, menus, onSelect, className, style } = props;
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpenMenuId(null);
      }
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpenMenuId(null);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenuId]);

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (menus.length === 0) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const delta = event.key === "ArrowRight" ? 1 : -1;
      const nextIndex = (index + delta + menus.length) % menus.length;
      const nextMenu = menus[nextIndex];
      const triggers = rootRef.current?.querySelectorAll<HTMLButtonElement>(
        `[data-menubar-trigger="true"]`,
      );
      triggers?.[nextIndex]?.focus();
      if (openMenuId !== null && nextMenu) {
        setOpenMenuId(nextMenu.id);
      }
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      const menu = menus[index];
      if (menu) setOpenMenuId(menu.id);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpenMenuId(null);
    }
  };

  return (
    <div
      {...rootAttributes(props)}
      ref={rootRef}
      role="menubar"
      aria-label={label}
      className={classes(rootPart("Menubar"), className)}
      style={style}
    >
      {menus.map((menu, index) => {
        const isOpen = openMenuId === menu.id;
        return (
          <div key={menu.id} className={MENUBAR_PARTS.menuWrap}>
            <button
              type="button"
              role="menuitem"
              data-menubar-trigger="true"
              aria-haspopup="menu"
              aria-expanded={isOpen}
              className={MENUBAR_PARTS.trigger}
              onClick={() => setOpenMenuId(isOpen ? null : menu.id)}
              onMouseEnter={() => {
                if (openMenuId !== null && openMenuId !== menu.id) {
                  setOpenMenuId(menu.id);
                }
              }}
              onKeyDown={(event) => handleTriggerKeyDown(event, index)}
            >
              {menu.label}
            </button>
            {isOpen && (
              <div role="menu" aria-label={menu.label} className={MENUBAR_PARTS.popup}>
                {menu.items.map((item) =>
                  item.separator ? (
                    <hr key={item.id} className={MENUBAR_PARTS.separator} />
                  ) : (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      disabled={item.disabled}
                      data-danger={item.danger ? "true" : undefined}
                      className={MENUBAR_PARTS.item}
                      onClick={() => {
                        if (item.disabled) return;
                        onSelect?.(item.id);
                        setOpenMenuId(null);
                      }}
                    >
                      <span className={MENUBAR_PARTS.itemLabel}>{item.label}</span>
                      {item.shortcut && (
                        <span className={MENUBAR_PARTS.shortcut}>{item.shortcut}</span>
                      )}
                    </button>
                  ),
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
