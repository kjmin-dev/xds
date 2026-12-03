import {
  ACCORDION_PARTS,
  type AccordionBaseProps,
  type AccordionItemBase,
  classes,
  focusTitleOnClick,
  setPanelOpen,
} from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import * as accordion from "@zag-js/accordion";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import { createEffect, createMemo, createUniqueId, type Element, For, Show } from "solid-js";
import { Icon } from "./Icon.tsx";
import { type RootProps, rootAttributes, withStyle } from "./root.ts";

export type AccordionItem<Value extends string = string> = AccordionItemBase<Value> & {
  /** The body, shown under the title while the item is open. */
  content: Element;
};

export type AccordionProps<Value extends string = string> = AccordionBaseProps<Value> &
  RootProps & {
    items: readonly AccordionItem<Value>[];
    onChange: (expanded: Value[]) => void;
  };

/**
 * Items whose bodies open and close under their titles, separated by hairlines. The chevron
 * turns over when an item is open, so the state does not depend on color. Opening and closing
 * animate the height, and do not for people who ask for less motion.
 *
 * Each title is a heading holding a button that says whether its body is expanded and which
 * body it controls. A closed body is hidden, but the browser's find in page still opens it.
 */
export function Accordion<Value extends string = string>(props: AccordionProps<Value>) {
  const id = createUniqueId();
  const service = useMachine(accordion.machine, () => ({
    id,
    // The app's id goes on the root, where Zag looks for it by this one.
    ids: { root: props.id },
    value: [...props.expanded],
    onValueChange: (details: accordion.ValueChangeDetails) =>
      props.onChange(details.value as Value[]),
    multiple: props.multiple ?? false,
    collapsible: true,
    hiddenUntilFound: true,
  }));
  const api = createMemo(() => accordion.connect(service, normalizeProps));
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  const body = (value: Value) => {
    // The panel hides itself once it has finished closing; see Panel.
    const { hidden: _hidden, ...attributes } = api().getItemContentProps({ value });
    return attributes as JSX.HTMLAttributes<HTMLDivElement>;
  };
  return (
    <div {...root} class={classes("acme-accordion", props.class)}>
      <For each={props.items}>
        {(item) => (
          <div {...api().getItemProps({ value: item.value })} class="acme-accordion__item">
            <h3
              {...api().getItemHeaderProps({ value: item.value })}
              class="acme-accordion__heading"
            >
              <button
                {...mergeProps(() => api().getItemTriggerProps({ value: item.value }), {
                  // Runs before Zag's handler.
                  onClick: focusTitleOnClick,
                })}
                class="acme-accordion__trigger group"
              >
                <span class={ACCORDION_PARTS.text}>
                  <span class={ACCORDION_PARTS.title}>{item.title}</span>
                  <Show when={item.description}>
                    {(description) => (
                      <span class={ACCORDION_PARTS.description}>{description()}</span>
                    )}
                  </Show>
                </span>
                <Icon name="chevron-down" size="sm" class={ACCORDION_PARTS.chevron} />
              </button>
            </h3>
            <Panel open={api().value.includes(item.value)} attributes={body(item.value)}>
              {item.content}
            </Panel>
          </div>
        )}
      </For>
    </div>
  );
}

/**
 * An item's body. Its height moves between zero and the height of what it holds, and it is
 * hidden only once it has finished closing.
 */
function Panel(props: {
  open: boolean;
  attributes: JSX.HTMLAttributes<HTMLDivElement>;
  children: Element;
}) {
  let panel!: HTMLDivElement;
  let rendered = false;
  // A page rendered on the server shows the panel before the effect below can run, so a closed
  // one starts hidden. Read once so the effect owns `hidden` from then on.
  const closedAtFirst = !props.open;
  createEffect(
    () => props.open,
    (open) => {
      const stop = setPanelOpen(panel, open, rendered);
      rendered = true;
      // The next toggle takes over from this one.
      return stop;
    },
  );
  // A group: a region is a landmark, and a page of accordions would fill the list of
  // landmarks. A closed one is left out of the accessibility tree as soon as it starts closing;
  // `hidden="until-found"` alone leaves the empty group in it.
  return (
    // A group, not a fieldset: it is the body of a disclosure, not a set of form fields.
    <div
      {...props.attributes}
      ref={(element) => (panel = element)}
      hidden={closedAtFirst || undefined}
      role="group"
      aria-hidden={props.open ? undefined : "true"}
      class="acme-accordion__panel"
    >
      <div class="acme-accordion__body">{props.children}</div>
    </div>
  );
}
