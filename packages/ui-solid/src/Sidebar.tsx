import type { IconGlyph } from "@acme/tokens";
import {
  classes,
  createRowScroller,
  flattenSidebarSections,
  rootPart,
  SIDEBAR_PARTS,
  type SidebarBaseProps,
  sidebarClass,
  sidebarCount,
  sidebarIconClass,
  sidebarItemCount,
  sidebarRailButtonClass,
  sidebarSectionClass,
  sidebarTitleClass,
  VIRTUAL_ROWS_FROM,
} from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import { createMemo, createUniqueId, type Element, For, Show } from "solid-js";
import { createDirection } from "./direction.ts";
import { Icon } from "./Icon.tsx";
import { PlaceRow } from "./ListRow.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { TooltipBeside } from "./Tooltip.tsx";
import { withTrigger } from "./trigger.ts";
import { createVirtualRows } from "./virtual-rows.ts";

export type { SidebarItem, SidebarSection } from "@acme/ui-core";

export type SidebarProps<Value extends string = string> = SidebarBaseProps<Value> &
  RootProps & {
    onChange: (value: Value) => void;
    /** At the top, such as the app's name. It has to fit the rail itself while collapsed. */
    header?: Element;
    /** At the bottom, such as an account row. It has to fit the rail itself while collapsed. */
    footer?: Element;
  };

const ROOT = rootPart("Sidebar");

/**
 * The top-level places of an app used with a pointer: the counterpart of TabBar on touch. Each
 * row is a compact list row; the current one is selected, its title heavier and its icon
 * filled, so the place does not depend on the tint alone.
 *
 * It is navigation named by `label`, and the current row says it is the current page.
 * Collapsed, the rows keep their names, and show them in a Tooltip under a pointer and on
 * keyboard focus.
 */
export function Sidebar<Value extends string = string>(props: SidebarProps<Value>) {
  const id = createUniqueId();
  const collapsed = () => props.collapsed ?? false;
  const virtual = createMemo(() => sidebarItemCount(props.sections) >= VIRTUAL_ROWS_FROM);
  const flatEntries = createMemo(() =>
    virtual() ? flattenSidebarSections(props.sections, collapsed()) : [],
  );
  const scroller = createRowScroller({ rowHeight: 36 });
  let places: HTMLDivElement | undefined;
  const drawn = createVirtualRows(
    scroller,
    virtual,
    flatEntries,
    () => true,
    () => places,
    "[data-sidebar-entry]",
  );
  const { direction, directionRef } = createDirection();

  return (
    <nav
      {...rootAttributes(props)}
      aria-label={props.label}
      class={classes(ROOT, sidebarClass(collapsed()), props.class)}
      style={props.style}
    >
      <Show when={props.header}>
        {(header) => <div class={SIDEBAR_PARTS.edge}>{header()}</div>}
      </Show>
      {/* The places scroll when there are more than fit; the header and footer stay. */}
      <div
        ref={(element) => {
          places = element;
          directionRef(element);
        }}
        class={SIDEBAR_PARTS.places}
      >
        <Show
          when={virtual()}
          fallback={
            <For each={props.sections}>
              {(section, index) => {
                // A section has nothing but its position to tell it apart: titles are optional.
                const title = () => `${id}-${index()}`;
                return (
                  <div class={sidebarSectionClass(index(), collapsed())}>
                    <Show when={section.title}>
                      {(text) => (
                        <p id={title()} class={sidebarTitleClass(collapsed())}>
                          {text()}
                        </p>
                      )}
                    </Show>
                    <Show when={collapsed() && index() > 0}>
                      <div aria-hidden="true" class={SIDEBAR_PARTS.rule} />
                    </Show>
                    <ul
                      aria-labelledby={section.title ? title() : undefined}
                      class={SIDEBAR_PARTS.list}
                    >
                      <For each={section.items}>
                        {(item) => {
                          const selected = () => item.value === props.value;
                          return (
                            <li class={SIDEBAR_PARTS.item}>
                              <Show
                                when={collapsed()}
                                fallback={
                                  <PlaceRow
                                    compact
                                    current="page"
                                    selected={selected()}
                                    onPress={() => props.onChange(item.value)}
                                    title={item.label}
                                    leading={
                                      <Icon
                                        icon={item.icon}
                                        size="md"
                                        filled={selected()}
                                        class={sidebarIconClass(selected())}
                                      />
                                    }
                                    trailing={
                                      <Show when={sidebarCount(item.count)}>
                                        {(count) => (
                                          <span class={SIDEBAR_PARTS.count}>{count()}</span>
                                        )}
                                      </Show>
                                    }
                                  />
                                }
                              >
                                <TooltipBeside label={item.label} direction={direction()}>
                                  <RailButton
                                    label={item.label}
                                    icon={item.icon}
                                    selected={selected()}
                                    onPress={() => props.onChange(item.value)}
                                  />
                                </TooltipBeside>
                              </Show>
                            </li>
                          );
                        }}
                      </For>
                    </ul>
                  </div>
                );
              }}
            </For>
          }
        >
          <div
            class={SIDEBAR_PARTS.list}
            style={{
              "padding-top": `${drawn.before()}px`,
              "padding-bottom": `${drawn.after()}px`,
            }}
          >
            <For each={drawn.items()}>
              {(entry) => {
                if (entry.kind === "title") {
                  return <p class={sidebarTitleClass(collapsed())}>{entry.title}</p>;
                }
                if (entry.kind === "rule") {
                  return <div aria-hidden="true" class={SIDEBAR_PARTS.rule} />;
                }
                const item = entry.item;
                const selected = () => item.value === props.value;
                return (
                  <div data-sidebar-entry="" class={SIDEBAR_PARTS.item}>
                    <Show
                      when={collapsed()}
                      fallback={
                        <PlaceRow
                          compact
                          current="page"
                          selected={selected()}
                          onPress={() => props.onChange(item.value)}
                          title={item.label}
                          leading={
                            <Icon
                              icon={item.icon}
                              size="md"
                              filled={selected()}
                              class={sidebarIconClass(selected())}
                            />
                          }
                          trailing={
                            <Show when={sidebarCount(item.count)}>
                              {(count) => <span class={SIDEBAR_PARTS.count}>{count()}</span>}
                            </Show>
                          }
                        />
                      }
                    >
                      <TooltipBeside label={item.label} direction={direction()}>
                        <RailButton
                          label={item.label}
                          icon={item.icon}
                          selected={selected()}
                          onPress={() => props.onChange(item.value)}
                        />
                      </TooltipBeside>
                    </Show>
                  </div>
                );
              }}
            </For>
          </div>
        </Show>
      </div>
      <Show when={props.footer}>
        {(footer) => <div class={SIDEBAR_PARTS.edge}>{footer()}</div>}
      </Show>
    </nav>
  );
}

/** A row of the collapsed rail. It is the trigger of the Tooltip that names it. */
function RailButton(props: {
  label: string;
  icon: IconGlyph;
  selected: boolean;
  onPress: () => void;
}) {
  const attributes = withTrigger(
    createMemo((): JSX.ButtonHTMLAttributes<HTMLButtonElement> => ({
      type: "button",
      class: sidebarRailButtonClass(props.selected),
      "aria-label": props.label,
      "aria-current": props.selected ? "page" : undefined,
      onClick: () => props.onPress(),
    })),
  );
  return (
    <button {...attributes}>
      <Icon icon={props.icon} size="md" filled={props.selected} />
    </button>
  );
}
