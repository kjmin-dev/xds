import { Button, CodeBlock, Divider, EmptyState, Icon, Kbd, Link, Text } from "@acme/ui-nsh";
import { View } from "nsh";
import { colors, input, radius, space } from "../../theme.ts";
import { Row, SectionCard } from "../SectionCard.tsx";

function Swatch(props: { name: string; fill: string }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space[2],
        paddingHorizontal: space[2],
        paddingVertical: space[1],
        borderRadius: radius.sm,
        borderWidth: 1,
        borderColor: colors().borderDefault,
      }}
    >
      <View
        style={{ width: 16, height: 16, borderRadius: radius.sm, backgroundColor: props.fill }}
      />
      <Text variant="detail">{props.name}</Text>
    </View>
  );
}

export function Foundations() {
  // A key is a keyboard's, which the contract keeps for the pointer clients.
  const pointer = () => input() === "pointer";
  return (
    <SectionCard
      title="Foundations & Typography"
      description={
        pointer()
          ? "Color tokens, typography scale, Kbd, Link, CodeBlock, Divider, and EmptyState."
          : "Color tokens, typography scale, Link, CodeBlock, Divider, and EmptyState."
      }
    >
      <Row>
        <Swatch name="Accent" fill={colors().accentDefault} />
        <Swatch name="Success" fill={colors().statusSuccess} />
        <Swatch name="Warning" fill={colors().statusWarning} />
        <Swatch name="Danger" fill={colors().statusDanger} />
        <Swatch name="Surface" fill={colors().backgroundSurface} />
      </Row>
      <Divider />
      <View style={{ gap: space[1] }}>
        <Text variant="display">Display</Text>
        <Text variant="title">Title</Text>
        <Text variant="heading">Heading</Text>
        <Text variant="body-strong">Body strong</Text>
        <Text variant="body">Body text</Text>
        <Text variant="label">Label</Text>
        <Text variant="detail" tone="secondary">
          Secondary detail
        </Text>
        <Text variant="footnote" tone="tertiary">
          Footnote
        </Text>
      </View>
      <Row gap={space[3]}>
        {pointer() ? <Kbd label="Cmd+K" /> : null}
        <Link label="Documentation" href="https://example.com" />
        <Icon name="sparkles" size="md" />
        <Icon name="heart" size="md" filled color={colors().textAccent} />
      </Row>
      <CodeBlock
        title="total.ts"
        language="ts"
        code={
          '// What the cart comes to.\nfunction total(prices: number[]) {\n  if (prices.length === 0) return "0.00";\n  return sum(prices).toFixed(2);\n}'
        }
        showLineNumbers
      />
      <EmptyState
        title="No items yet"
        description="Create your first item to get started."
        icon="bell"
        action={<Button>Create</Button>}
      />
    </SectionCard>
  );
}
