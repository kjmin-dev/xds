import {
  BREADCRUMB_PARTS,
  BREADCRUMB_SEPARATOR,
  type BreadcrumbBaseProps,
  classes,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { Link } from "./Link.tsx";
import type { RootProps } from "./root.ts";

export type { BreadcrumbItem } from "@acme/ui-core";

export type BreadcrumbProps = BreadcrumbBaseProps & RootProps;

/**
 * Where the current view sits in the app: the places above it, each a link, then the view
 * itself. A navigation landmark; the current place is marked as the page.
 */
export function Breadcrumb(props: BreadcrumbProps) {
  const { items, label, className, style } = props;
  const labels = useLabels();
  const last = items.length - 1;
  return (
    <nav
      {...rootAttributes(props)}
      aria-label={label ?? labels.breadcrumb}
      className={classes(rootPart("Breadcrumb"), className)}
      style={style}
    >
      <ol className={BREADCRUMB_PARTS.list}>
        {items.map((item, index) => (
          // Two places of a trail can share a label, so a place is known by where it is.
          <li key={index} className={BREADCRUMB_PARTS.item}>
            {index === last ? (
              <span aria-current="page" className={BREADCRUMB_PARTS.current}>
                {item.label}
              </span>
            ) : (
              <>
                <Link
                  {...(item.href === undefined ? {} : { href: item.href })}
                  {...(item.onPress === undefined ? {} : { onPress: item.onPress })}
                >
                  {item.label}
                </Link>
                <Icon
                  name={BREADCRUMB_SEPARATOR.name}
                  size={BREADCRUMB_SEPARATOR.size}
                  className={BREADCRUMB_PARTS.separator}
                />
              </>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
