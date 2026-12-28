import { syncThemeScope } from "@acme/ui-core";
import { Portal as SolidPortal } from "@solidjs/web";
import { type Element, onSettled } from "solid-js";
import { useOverlayContainer } from "./OverlayContainer.tsx";

/**
 * Renders `children` at the end of the body, or of the closest OverlayContainer's element, while
 * mirroring any subtree `[data-theme]` and `[data-acme-theme]` attributes from where the portal
 * sits so scoped themes reach portaled overlays.
 */
export function Portal(props: { children: Element }) {
  let anchor: HTMLSpanElement | undefined;
  let host: HTMLDivElement | undefined;
  const container = useOverlayContainer();
  onSettled(() => syncThemeScope(anchor, host));
  return (
    <>
      <span ref={(element) => (anchor = element)} hidden style={{ display: "none" }} />
      <SolidPortal mount={container()}>
        <div ref={(element) => (host = element)} style={{ display: "contents" }}>
          {props.children}
        </div>
      </SolidPortal>
    </>
  );
}
