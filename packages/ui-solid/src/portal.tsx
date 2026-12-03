import { syncThemeScope } from "@acme/ui-core";
import { Portal as SolidPortal } from "@solidjs/web";
import { type Element, onSettled } from "solid-js";

/**
 * Renders `children` at the end of the body while mirroring any subtree `[data-theme]` and
 * `[data-acme-theme]` attributes from where the portal sits so scoped themes reach portaled
 * overlays.
 */
export function Portal(props: { children: Element }) {
  let anchor: HTMLSpanElement | undefined;
  let host: HTMLDivElement | undefined;
  onSettled(() => syncThemeScope(anchor, host));
  return (
    <>
      <span ref={(element) => (anchor = element)} hidden style={{ display: "none" }} />
      <SolidPortal>
        <div ref={(element) => (host = element)} style={{ display: "contents" }}>
          {props.children}
        </div>
      </SolidPortal>
    </>
  );
}
