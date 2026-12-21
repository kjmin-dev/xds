import { AspectRatio, Text } from "@acme/ui";

export function AspectRatioDemo() {
  return (
    <div style={{ maxWidth: 360 }}>
      <AspectRatio ratio="16:9">
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "grid",
            placeItems: "center",
            background: "var(--xds-color-background-base)",
            border: "1px solid var(--xds-color-border-default)",
            borderRadius: "var(--xds-radius-md)",
          }}
        >
          <Text variant="detail" tone="secondary">
            16:9 AspectRatio
          </Text>
        </div>
      </AspectRatio>
    </div>
  );
}
