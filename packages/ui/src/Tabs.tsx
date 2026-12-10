import {
  classes,
  isControlled,
  moveRovingFocus,
  observeTabIndicator,
  rootAttributes,
  TAB_SELECTOR,
  type TabIndicatorObserver,
  type TabsBaseProps,
  tabStopIndex,
  tabsClass,
} from "@acme/ui-core";
import { useLayoutEffect, useRef, useState } from "react";
import { useControllable } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import type { RootProps } from "./root.ts";

export type TabsProps<Value extends string> = TabsBaseProps<Value> &
  RootProps & {
    onChange?: (value: Value) => void;
  };

/**
 * Switches between views inside one screen. For two to four short modes a SegmentedControl is
 * lighter; tabs are for more items, longer labels, or a row that may have to scroll.
 *
 * The selected tab is underlined as well as darker, so the choice does not depend on color.
 * This is only the row: the app shows the view that matches `value`. The arrow keys move
 * between tabs. Without `value` the tabs keep their own, from `defaultValue`, or the first.
 */
export function Tabs<Value extends string>(props: TabsProps<Value>) {
  const { items, value: given, onChange, label, fullWidth = false, className, style } = props;
  const defaultValue = props.defaultValue ?? items[0]?.value;
  const [value, setValue] = useControllable<Value | undefined>(
    isControlled(props, "value"),
    given,
    defaultValue,
    // A change always selects a tab.
    (next) => {
      if (next !== undefined) onChange?.(next);
    },
  );
  const [focused, setFocused] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<TabIndicatorObserver | null>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    const indicator = indicatorRef.current;
    if (!list || !indicator) return;
    const observer = observeTabIndicator(list, indicator);
    observerRef.current = observer;
    return () => {
      observer.disconnect();
      observerRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    observerRef.current?.sync(false);
  }, [value, items, fullWidth]);

  return (
    // The recipe's first class is the root part, `acme-tabs`.
    <div
      {...rootAttributes(props)}
      className={classes(tabsClass(fullWidth), className)}
      style={style}
    >
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        aria-orientation="horizontal"
        className="acme-tabs__list"
        onBlur={(event) => {
          if (!listRef.current?.contains(event.relatedTarget as Node | null)) setFocused(null);
        }}
      >
        {items.map((item) => {
          const selected = item.value === value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={selected}
              data-value={item.value}
              tabIndex={tabStopIndex(focused, item.value, selected ? 0 : -1)}
              className="acme-tabs__tab"
              onFocus={() => setFocused(item.value)}
              onClick={() => setValue(item.value)}
              onKeyDown={(event) => {
                const target = moveRovingFocus(
                  listRef.current,
                  TAB_SELECTOR,
                  event.currentTarget,
                  event,
                  { orientation: "horizontal", loop: true },
                );
                if (!target) return;
                event.preventDefault();
                const next = target.dataset.value as Value | undefined;
                if (next !== undefined) setValue(next);
              }}
            >
              {item.icon && <Icon icon={item.icon} size="sm" />}
              {item.label}
            </button>
          );
        })}
        <div ref={indicatorRef} hidden aria-hidden="true" className="acme-tabs__indicator" />
      </div>
    </div>
  );
}
