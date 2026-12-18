import {
  classes,
  rootAttributes,
  rootPart,
  TIMELINE_PARTS,
  type TimelineBaseProps,
} from "@acme/ui-core";
import type { RootProps } from "./root.ts";

export type { TimelineItem, TimelineTone } from "@acme/ui-core";

export type TimelineProps = TimelineBaseProps & RootProps;

/** Displays a chronological vertical list of events with status markers and connecting rails. */
export function Timeline(props: TimelineProps) {
  const { items, className, style } = props;
  return (
    <ol
      {...rootAttributes(props)}
      className={classes(rootPart("Timeline"), TIMELINE_PARTS.root, className)}
      style={style}
    >
      {items.map((item) => {
        const tone = item.tone ?? "neutral";
        return (
          <li key={item.id} className={TIMELINE_PARTS.item}>
            <div className={TIMELINE_PARTS.rail} aria-hidden="true">
              <span className={`${TIMELINE_PARTS.dot} ${TIMELINE_PARTS.dot}--${tone}`} />
              <span className={TIMELINE_PARTS.line} />
            </div>
            <div className={TIMELINE_PARTS.content}>
              <div className={TIMELINE_PARTS.header}>
                <span className={TIMELINE_PARTS.title}>{item.title}</span>
                {item.timestamp && (
                  <span className={TIMELINE_PARTS.timestamp}>{item.timestamp}</span>
                )}
              </div>
              {item.description && <p className={TIMELINE_PARTS.description}>{item.description}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
