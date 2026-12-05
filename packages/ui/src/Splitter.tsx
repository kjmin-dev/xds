import { classes, rootAttributes, splitterOptions, type SplitterBaseProps } from "@acme/ui-core";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import * as splitter from "@zag-js/splitter";
import { Fragment, type ReactNode, useId } from "react";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";
export type { SplitterPanel } from "@acme/ui-core";
export type SplitterProps = SplitterBaseProps<ReactNode> &
  RootProps & { onSizesChange?: (sizes: number[]) => void };
export function Splitter(props: SplitterProps) {
  const labels = useLabels();
  const service = useMachine(splitter.machine, {
    id: useId(),
    ...splitterOptions(props),
    onResize: (details) => props.onSizesChange?.(details.size),
  });
  const api = splitter.connect(service, normalizeProps);
  return (
    <div
      {...mergeProps(api.getRootProps(), { ...rootAttributes(props), style: props.style })}
      role="group"
      aria-label={props.label}
      className={classes("acme-splitter", props.className)}
    >
      {props.panels.map((panel, i) => {
        const after = props.panels[i + 1];
        return (
          <Fragment key={panel.id}>
            <div
              {...api.getPanelProps({ id: encodeURIComponent(panel.id) })}
              className="acme-splitter__panel"
            >
              {panel.children}
            </div>
            {after && (
              <div
                {...api.getResizeTriggerProps({
                  id: `${encodeURIComponent(panel.id)}:${encodeURIComponent(after.id)}`,
                })}
                aria-label={labels.resizePane}
                className="acme-splitter__handle"
              />
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
