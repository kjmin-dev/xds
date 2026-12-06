import { classes, isControlled, type TabsBaseProps, tabStopIndex, tabsClass } from "@acme/ui-core";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import * as tabs from "@zag-js/tabs";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { createControllable } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { withStyle } from "./zag-style.ts";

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
  const id = createUniqueId();
  const value = createControllable<Value | undefined>({
    controlled: () => isControlled(props, "value"),
    value: () => props.value,
    defaultValue: () => props.defaultValue ?? props.items[0]?.value,
    onChange: (next) => {
      if (next !== undefined) props.onChange?.(next);
    },
  });
  const service = useMachine(tabs.machine, () => ({
    id,
    // The app's id goes on the root, where Zag looks for it by this one.
    ids: { root: props.id },
    // Zag's own while the tabs are empty and nothing is chosen.
    value: value.value() ?? null,
    onValueChange: (details: tabs.ValueChangeDetails) => value.set(details.value as Value),
  }));
  const api = createMemo(() => tabs.connect(service, normalizeProps));
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  return (
    // Its root part, `acme-tabs`, is in the recipe.
    <div {...root} class={classes(tabsClass(props.fullWidth), props.class)}>
      <div {...api().getListProps()} aria-label={props.label} class="acme-tabs__list">
        <For each={props.items}>
          {(item) => {
            const trigger = () => api().getTriggerProps({ value: item.value });
            // Zag's props carry it as `tabIndex`, which Solid's types do not list.
            const tabIndex = () =>
              tabStopIndex(
                api().focusedValue,
                item.value,
                (trigger() as { tabIndex?: number }).tabIndex,
              );
            return (
              <button
                {...mergeProps(trigger, () => ({ tabIndex: tabIndex() }))}
                // Zag points the selected tab at its panel, which this row never renders: the
                // app shows the view. A reference to an element that does not exist is invalid.
                aria-controls={undefined}
                class="acme-tabs__tab"
              >
                <Show when={item.icon}>{(name) => <Icon icon={name()} size="sm" />}</Show>
                {item.label}
              </button>
            );
          }}
        </For>
        <div {...api().getIndicatorProps()} class="acme-tabs__indicator" />
      </div>
    </div>
  );
}
