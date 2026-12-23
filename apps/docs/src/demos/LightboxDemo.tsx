import { Button, Lightbox } from "@acme/ui";
import { useState } from "react";

const ITEMS = [
  {
    id: "slide-1",
    src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='360'%3E%3Crect width='640' height='360' fill='%234f46e5'/%3E%3Ctext x='50%25' y='50%25' fill='white' font-family='sans-serif' font-size='24' text-anchor='middle' dominant-baseline='middle'%3EToken Overview%3C/text%3E%3C/svg%3E",
    alt: "Token overview slide",
    caption: "Semantic light and dark tokens",
  },
  {
    id: "slide-2",
    src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='360'%3E%3Crect width='640' height='360' fill='%2318181c'/%3E%3Ctext x='50%25' y='50%25' fill='white' font-family='sans-serif' font-size='24' text-anchor='middle' dominant-baseline='middle'%3EComponent Contract%3C/text%3E%3C/svg%3E",
    alt: "Component contract slide",
    caption: "Cross-platform parity",
  },
];

export function LightboxDemo() {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);

  return (
    // The viewer fills the frame, so the frame has to be tall enough to hold a picture.
    <div className="flex min-h-96 items-start">
      <Button variant="secondary" onPress={() => setOpen(true)}>
        Open the slides
      </Button>
      <Lightbox
        open={open}
        items={ITEMS}
        index={index}
        onIndexChange={setIndex}
        onOpenChange={setOpen}
      />
    </div>
  );
}
