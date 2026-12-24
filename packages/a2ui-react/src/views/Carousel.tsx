import { Carousel } from "@acme/ui";
import { child, items, type View } from "./helpers.tsx";

export const view: View<"Carousel"> = ({ props, buildChild }) => (
  <Carousel
    label={props.label ?? ""}
    index={props.index ?? 0}
    onIndexChange={props.setIndex}
    loop={props.loop}
    showControls={props.showControls}
    showIndicators={props.showIndicators}
    items={items(props.items).map((item, i) => ({
      id: item.id ?? String(i),
      label: item.label ?? String(i + 1),
      content: child(buildChild, item.content),
    }))}
  />
);
