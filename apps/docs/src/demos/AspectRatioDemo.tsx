import { AspectRatio, Text } from "@acme/ui";

export function AspectRatioDemo() {
  return (
    <div style={{ maxWidth: 360 }}>
      <AspectRatio ratio="16:9">
        <div className="grid size-full place-items-center rounded-acme-md border border-acme-border-default bg-acme-background-base">
          <Text variant="detail" tone="secondary">
            16:9 AspectRatio
          </Text>
        </div>
      </AspectRatio>
    </div>
  );
}
