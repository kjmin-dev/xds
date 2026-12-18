import {
  classes,
  DESCRIPTION_LIST_PARTS,
  type DescriptionListBaseProps,
  descriptionListClass,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import type { RootProps } from "./root.ts";

export type { DescriptionItem, DescriptionListLayout } from "@acme/ui-core";

export type DescriptionListProps = DescriptionListBaseProps & RootProps;

/** Displays structured term-and-description metadata pairs. */
export function DescriptionList(props: DescriptionListProps) {
  const { items, layout = "stacked", columns, className, style } = props;
  return (
    <dl
      {...rootAttributes(props)}
      className={classes(
        rootPart("DescriptionList"),
        descriptionListClass({ layout, columns }),
        className,
      )}
      style={style}
    >
      {items.map((item, index) => (
        <div key={item.id ?? `${item.term}-${index}`} className={DESCRIPTION_LIST_PARTS.item}>
          <dt className={DESCRIPTION_LIST_PARTS.term}>{item.term}</dt>
          <dd className={DESCRIPTION_LIST_PARTS.description}>{item.description}</dd>
        </div>
      ))}
    </dl>
  );
}
