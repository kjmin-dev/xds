import {
  classes,
  isControlled,
  moveRovingFocus,
  observeTabIndicator,
  TAB_SELECTOR,
  type TabIndicatorObserver,
  type TabsBaseProps,
  tabStopIndex,
  tabsClass,
} from "@acme/ui-core";
import { createEffect, createSignal, For, Show } from "solid-js";
import { createControllable } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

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
 * between tabs. Without `value` they keep their own, from `defaultValue`, or the first tab.
 */
export function Tabs<Value extends string>(props: TabsProps<Value>) {
  const value = createControllable<Value | undefined>({
    controlled: () => isControlled(props, "value"),
    value: () => props.value,
    defaultValue: () => props.defaultValue ?? props.items[0]?.value,
    onChange: (next) => {
      if (next !== undefined) props.onChange?.(next);
    },
  });
  const [focused, setFocused] = createSignal<string | null>(null);
  const [listElement, setListElement] = createSignal<HTMLDivElement>();
  const [indicatorElement, setIndicatorElement] = createSignal<HTMLDivElement>();
  let observer: TabIndicatorObserver | undefined;

  createEffect(
    () => [listElement(), indicatorElement()] as const,
    ([list, indicator]) => {
      if (!list || !indicator) return;
      observer = observeTabIndicator(list, indicator);
      return () => {
        observer?.disconnect();
        observer = undefined;
      };
    },
  );

  createEffect(
    () => [value.value(), props.items, props.fullWidth] as const,
    () => {
      observer?.sync(false);
    },
  );

  return (
    // Its root part, `acme-tabs`, is in the recipe.
    <div
      {...rootAttributes(props)}
      class={classes(tabsClass(props.fullWidth), props.class)}
      style={props.style}
    >
      <div
        ref={setListElement}
        role="tablist"
        aria-label={props.label}
        aria-orientation="horizontal"
        class="acme-tabs__list"
        onFocusOut={(event) => {
          if (!listElement()?.contains(event.relatedTarget as Node | null)) setFocused(null);
        }}
      >
        <For each={props.items}>
          {(item) => {
            const selected = () => item.value === value.value();
            return (
              <button
                type="button"
                role="tab"
                aria-selected={selected() ? "true" : "false"}
                data-value={item.value}
                tabindex={tabStopIndex(focused(), item.value, selected() ? 0 : -1)}
                class="acme-tabs__tab"
                onFocus={() => setFocused(() => item.value)}
                onClick={() => value.set(item.value)}
                onKeyDown={(event) => {
                  const target = moveRovingFocus(
                    listElement(),
                    TAB_SELECTOR,
                    event.currentTarget,
                    event,
                    { orientation: "horizontal", loop: true },
                  );
                  if (!target) return;
                  event.preventDefault();
                  const next = target.dataset.value as Value | undefined;
                  if (next !== undefined) value.set(next);
                }}
              >
                <Show when={item.icon}>{(name) => <Icon icon={name()} size="sm" />}</Show>
                {item.label}
              </button>
            );
          }}
        </For>
        <div ref={setIndicatorElement} hidden aria-hidden="true" class="acme-tabs__indicator" />
      </div>
    </div>
  );
}
