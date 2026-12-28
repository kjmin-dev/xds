import { chevronDown } from "@acme/tokens/icons";
import {
  ACCORDION_PARTS,
  type AccordionBaseProps,
  type AccordionItemBase,
  classes,
  moveRovingFocus,
  rootAttributes,
  toggleAccordionValue,
} from "@acme/ui-core";
import { type ReactNode, useId, useRef } from "react";
import { Icon } from "./Icon.tsx";
import { usePanel } from "./panel.ts";
import type { RootProps } from "./root.ts";

export type AccordionItem<Value extends string = string> = AccordionItemBase<Value> & {
  /** The body, shown under the title while the item is open. */
  content: ReactNode;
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
  const { items, expanded, onChange, multiple = false, className, style } = props;
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  return (
    <div
      {...rootAttributes(props)}
      ref={rootRef}
      className={classes("acme-accordion", className)}
      style={style}
    >
      {items.map((item) => {
        const open = expanded.includes(item.value);
        const state = open ? "open" : "closed";
        const triggerId = `${id}-trigger-${item.value}`;
        const panelId = `${id}-panel-${item.value}`;
        return (
          <div key={item.value} data-state={state} className="acme-accordion__item">
            <h3 data-state={state} className="acme-accordion__heading">
              <button
                id={triggerId}
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                data-state={state}
                className="acme-accordion__trigger group"
                onClick={() => onChange(toggleAccordionValue(expanded, item.value, multiple))}
                onKeyDown={(event) => {
                  if (
                    moveRovingFocus(
                      rootRef.current,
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
                <span className={ACCORDION_PARTS.text}>
                  <span className={ACCORDION_PARTS.title}>{item.title}</span>
                  {item.description && (
                    <span className={ACCORDION_PARTS.description}>{item.description}</span>
                  )}
                </span>
                <Icon icon={chevronDown} size="sm" className={ACCORDION_PARTS.chevron} />
              </button>
            </h3>
            <Panel
              id={panelId}
              labelledBy={triggerId}
              open={open}
              onFind={() => {
                if (!open) onChange(toggleAccordionValue(expanded, item.value, multiple));
              }}
            >
              {item.content}
            </Panel>
          </div>
        );
      })}
    </div>
  );
}

/**
 * An item's body. Its height moves between zero and the height of what it holds, and it is
 * hidden only once it has finished closing.
 */
function Panel({
  id,
  labelledBy,
  open,
  onFind,
  children,
}: {
  id: string;
  labelledBy: string;
  open: boolean;
  onFind: () => void;
  children: ReactNode;
}) {
  const { panelRef, hidden } = usePanel(open, onFind);
  // A group: a region is a landmark, and a page of accordions would fill the list of
  // landmarks. A closed one is left out of the accessibility tree as soon as it starts closing;
  // `hidden="until-found"` alone leaves the empty group in it.
  return (
    // A group, not a fieldset: it is the body of a disclosure, not a set of form fields.
    <div
      id={id}
      ref={panelRef}
      hidden={hidden}
      role="group"
      aria-labelledby={labelledBy}
      aria-hidden={open ? undefined : true}
      data-state={open ? "open" : "closed"}
      className="acme-accordion__panel"
    >
      <div className="acme-accordion__body">{children}</div>
    </div>
  );
}
