import {
  BREADCRUMB_PARTS,
  BREADCRUMB_SEPARATOR,
  type BreadcrumbBaseProps,
  classes,
  rootPart,
} from "@acme/ui-core";
import { For, Show } from "solid-js";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { Link } from "./Link.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { BreadcrumbItem } from "@acme/ui-core";

export type BreadcrumbProps = BreadcrumbBaseProps & RootProps;

const ROOT = rootPart("Breadcrumb");

/**
 * Where the current view sits in the app: the places above it, each a link, then the view
 * itself. A navigation landmark; the current place is marked as the page.
 */
export function Breadcrumb(props: BreadcrumbProps) {
  const labels = useLabels();
  return (
    <nav
      {...rootAttributes(props)}
      aria-label={props.label ?? labels().breadcrumb}
      class={classes(ROOT, props.class)}
      style={props.style}
    >
      <ol class={BREADCRUMB_PARTS.list}>
        <For each={props.items}>
          {(item, index) => (
            <li class={BREADCRUMB_PARTS.item}>
              <Show
                when={index() < props.items.length - 1}
                fallback={
                  <span aria-current="page" class={BREADCRUMB_PARTS.current}>
                    {item.label}
                  </span>
                }
              >
                <Link href={item.href} onPress={() => item.onPress?.()}>
                  {item.label}
                </Link>
                <Icon
                  icon={BREADCRUMB_SEPARATOR.icon}
                  size={BREADCRUMB_SEPARATOR.size}
                  class={BREADCRUMB_PARTS.separator}
                />
              </Show>
            </li>
          )}
        </For>
      </ol>
    </nav>
  );
}
