import { chevronDown } from "@acme/tokens/icons";
import {
  ACCORDION_PARTS,
  type AccordionBaseProps,
  type AccordionItemBase,
  classes,
  moveRovingFocus,
  rootAttributes,
  setPanelOpen,
  toggleAccordionValue,
} from "@acme/ui-core";
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "./Icon.tsx";
import type { RootProps } from "./root.ts";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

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
  const panel = useRef<HTMLDivElement>(null);
  // What the panel was last set to. A change animates; the first setting, and the same one
  // again when StrictMode runs the effect twice, do not.
  const shown = useRef<boolean>(undefined);
  // A page rendered on the server shows the panel before the effect below can run, so a
  // closed one starts hidden. The value never changes, so React leaves the attribute to the
  // effect from then on.
  const [closedAtFirst] = useState(!open);
  // Before the browser paints, so a closed panel never shows for a frame.
  useIsomorphicLayoutEffect(() => {
    if (!panel.current) return;
    const stop = setPanelOpen(
      panel.current,
      open,
      shown.current !== undefined && shown.current !== open,
    );
    shown.current = open;
    // The next toggle takes over from this one.
    return stop;
  }, [open]);
  // Opens a collapsed panel when browser Find-in-Page matches text inside `hidden="until-found"`.
  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    element.addEventListener("beforematch", onFind);
    return () => element.removeEventListener("beforematch", onFind);
  }, [onFind]);
  // A group: a region is a landmark, and a page of accordions would fill the list of
  // landmarks. A closed one is left out of the accessibility tree as soon as it starts closing;
  // `hidden="until-found"` alone leaves the empty group in it.
  return (
    // A group, not a fieldset: it is the body of a disclosure, not a set of form fields.
    <div
      id={id}
      ref={panel}
      hidden={closedAtFirst || undefined}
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
