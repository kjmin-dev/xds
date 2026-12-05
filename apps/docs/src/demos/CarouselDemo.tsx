import { Carousel } from "@acme/ui";

export function CarouselDemo() {
  return (
    <Carousel
      label="Reports"
      loop
      items={[
        { id: "review", label: "Review", content: "Design review" },
        { id: "release", label: "Release", content: "Release notes" },
      ]}
    />
  );
}
