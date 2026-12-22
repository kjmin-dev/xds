import { Lightbox } from "@acme/ui";
import { items, type View } from "./helpers.tsx";

export const view: View<"Lightbox"> = ({ props }) => (
  <Lightbox
    open={props.open ?? false}
    items={items(props.items).map((item, index) => ({
      id: item.id ?? String(index),
      src: item.src ?? "",
      alt: item.alt ?? "",
      caption: item.caption,
    }))}
    index={props.index}
    closeLabel={props.closeLabel}
    previousLabel={props.previousLabel}
    nextLabel={props.nextLabel}
    onIndexChange={(next) => {
      props.setIndex(next);
      void props.onIndexChange?.();
    }}
    onOpenChange={(next) => {
      props.setOpen(next);
      void props.onOpenChange?.();
    }}
  />
);
