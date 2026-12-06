import { chevronDown } from "@acme/tokens/icons";
import {
  ACCORDION_PARTS,
  type AccordionBaseProps,
  type AccordionItemBase,
  classes,
  moveRovingFocus,
  setPanelOpen,
  toggleAccordionValue,
} from "@acme/ui-core";
import { createEffect, createUniqueId, type Element, For, Show } from "solid-js";
import { Icon } from "./Icon.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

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
  let rootElement: HTMLDivElement | undefined;
  return (
    <div
      {...rootAttributes(props)}
      ref={(element) => {
        rootElement = element;
      }}
      class={classes("acme-accordion", props.class)}
      style={props.style}
    >
      <For each={props.items}>
        {(item) => {
          const open = () => props.expanded.includes(item.value);
          const state = () => (open() ? "open" : "closed");
          const triggerId = `${id}-trigger-${item.value}`;
          const panelId = `${id}-panel-${item.value}`;
          return (
            <div data-state={state()} class="acme-accordion__item">
              <h3 data-state={state()} class="acme-accordion__heading">
                <button
                  id={triggerId}
                  type="button"
                  aria-expanded={open() ? "true" : "false"}
                  aria-controls={panelId}
                  data-state={state()}
                  class="acme-accordion__trigger group"
                  onClick={() =>
                    props.onChange(
                      toggleAccordionValue(props.expanded, item.value, props.multiple ?? false),
                    )
                  }
                  onKeyDown={(event) => {
                    if (
                      moveRovingFocus(
                        rootElement,
                        ".acme-accordion__trigger",
                        event.currentTarget,
                        event,
                        { orientation: "vertical" },
                      )
                    ) {
                      event.preventDefault();
                    }
                  }}
                >
                  <span class={ACCORDION_PARTS.text}>
                    <span class={ACCORDION_PARTS.title}>{item.title}</span>
                    <Show when={item.description}>
                      {(description) => (
                        <span class={ACCORDION_PARTS.description}>{description()}</span>
                      )}
                    </Show>
                  </span>
                  <Icon icon={chevronDown} size="sm" class={ACCORDION_PARTS.chevron} />
                </button>
              </h3>
              <Panel
                id={panelId}
                labelledBy={triggerId}
                open={open()}
                onFind={() => {
                  if (!open()) {
                    props.onChange(
                      toggleAccordionValue(props.expanded, item.value, props.multiple ?? false),
                    );
                  }
                }}
              >
                {item.content}
              </Panel>
            </div>
          );
        }}
      </For>
    </div>
  );
}

/**
 * An item's body. Its height moves between zero and the height of what it holds, and it is
 * hidden only once it has finished closing.
 */
function Panel(props: {
  id: string;
  labelledBy: string;
  open: boolean;
  onFind: () => void;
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
  // Opens a collapsed panel when browser Find-in-Page matches text inside `hidden="until-found"`.
  createEffect(
    () => panel,
    (element) => {
      if (!element) return;
      const onBeforeMatch = () => props.onFind();
      element.addEventListener("beforematch", onBeforeMatch);
      return () => element.removeEventListener("beforematch", onBeforeMatch);
    },
  );
  // A group: a region is a landmark, and a page of accordions would fill the list of
  // landmarks. A closed one is left out of the accessibility tree as soon as it starts closing;
  // `hidden="until-found"` alone leaves the empty group in it.
  return (
    // A group, not a fieldset: it is the body of a disclosure, not a set of form fields.
    <div
      id={props.id}
      ref={(element) => (panel = element)}
      hidden={closedAtFirst || undefined}
      role="group"
      aria-labelledby={props.labelledBy}
      aria-hidden={props.open ? undefined : "true"}
      data-state={props.open ? "open" : "closed"}
      class="acme-accordion__panel"
    >
      <div class="acme-accordion__body">{props.children}</div>
    </div>
  );
}
