import { chevronLeft, chevronRight, x } from "@acme/tokens/icons";
import {
  clampLightboxIndex,
  classes,
  LIGHTBOX_PARTS,
  type LightboxBaseProps,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { useEffect, useState } from "react";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import type { RootProps } from "./root.ts";

export type { LightboxItem } from "@acme/ui-core";

export type LightboxProps = LightboxBaseProps &
  RootProps & {
    onIndexChange?: (index: number) => void;
    onOpenChange?: (open: boolean) => void;
  };

/** Fullscreen media viewer overlay with item navigation, zoom toggle, captions, and keyboard dismissal. */
export function Lightbox(props: LightboxProps) {
  const labels = useLabels();
  const {
    open,
    items,
    index,
    closeLabel,
    previousLabel,
    nextLabel,
    onIndexChange,
    onOpenChange,
    className,
    style,
  } = props;

  const [zoomed, setZoomed] = useState(false);
  const safeIndex = clampLightboxIndex(index, items.length);
  const current = items[safeIndex];
  const canPrev = safeIndex > 0;
  const canNext = safeIndex < items.length - 1;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onOpenChange?.(false);
      } else if (event.key === "ArrowLeft" && canPrev) {
        event.preventDefault();
        setZoomed(false);
        onIndexChange?.(safeIndex - 1);
      } else if (event.key === "ArrowRight" && canNext) {
        event.preventDefault();
        setZoomed(false);
        onIndexChange?.(safeIndex + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, canPrev, canNext, safeIndex, onIndexChange, onOpenChange]);

  if (!open || !current) return null;

  const resolvedClose = closeLabel ?? labels.close;
  const resolvedPrev = previousLabel ?? labels.previousSlide;
  const resolvedNext = nextLabel ?? labels.nextSlide;

  return (
    <Portal>
      <div
        {...rootAttributes(props)}
        className={classes(rootPart("Lightbox"), className)}
        style={style}
      >
        <div
          className={LIGHTBOX_PARTS.backdrop}
          aria-hidden="true"
          onClick={() => onOpenChange?.(false)}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label={current.alt}
          className={LIGHTBOX_PARTS.dialog}
        >
          <div className={LIGHTBOX_PARTS.header}>
            <span className={LIGHTBOX_PARTS.counter}>
              {safeIndex + 1} / {items.length}
            </span>
            <div className={LIGHTBOX_PARTS.controls}>
              <button
                type="button"
                className={LIGHTBOX_PARTS.zoom}
                aria-pressed={zoomed}
                onClick={() => setZoomed((prev) => !prev)}
              >
                {labels.zoom}
              </button>
              <button
                type="button"
                className={LIGHTBOX_PARTS.close}
                aria-label={resolvedClose}
                onClick={() => onOpenChange?.(false)}
              >
                <Icon icon={x} size="sm" />
              </button>
            </div>
          </div>
          <div className={LIGHTBOX_PARTS.stage}>
            <button
              type="button"
              className={LIGHTBOX_PARTS.prev}
              aria-label={resolvedPrev}
              disabled={!canPrev}
              onClick={() => {
                setZoomed(false);
                onIndexChange?.(safeIndex - 1);
              }}
            >
              <Icon icon={chevronLeft} size="sm" />
            </button>
            <div className={LIGHTBOX_PARTS.mediaWrap}>
              {current.src ? (
                <img
                  src={current.src}
                  alt={current.alt}
                  className={LIGHTBOX_PARTS.image}
                  data-zoomed={zoomed ? "true" : "false"}
                />
              ) : (
                <div className={LIGHTBOX_PARTS.placeholder} data-zoomed={zoomed ? "true" : "false"}>
                  {current.alt}
                </div>
              )}
            </div>
            <button
              type="button"
              className={LIGHTBOX_PARTS.next}
              aria-label={resolvedNext}
              disabled={!canNext}
              onClick={() => {
                setZoomed(false);
                onIndexChange?.(safeIndex + 1);
              }}
            >
              <Icon icon={chevronRight} size="sm" />
            </button>
          </div>
          {current.caption && <p className={LIGHTBOX_PARTS.caption}>{current.caption}</p>}
        </div>
      </div>
    </Portal>
  );
}
