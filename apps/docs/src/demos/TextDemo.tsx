import { Text } from "@acme/ui";
import { Row } from "./layout.tsx";

export function TextDemo() {
  return (
    <div className="flex flex-col gap-2">
      <Text variant="display" as="h1">
        Display 다람쥐 헌 쳇바퀴
      </Text>
      <Text variant="title" as="h2">
        Title 다람쥐 헌 쳇바퀴
      </Text>
      <Text variant="heading" as="h3">
        Heading 다람쥐 헌 쳇바퀴
      </Text>
      <Text variant="body">Body. The quick brown fox jumps over the lazy dog.</Text>
      <Text variant="body-strong">Body strong. The quick brown fox.</Text>
      <Text variant="label">Label</Text>
      <Text variant="detail" tone="secondary">
        Detail, in the secondary tone.
      </Text>
      <Text variant="footnote" tone="secondary">
        Footnote
      </Text>
      <Row>
        <Text tone="accent">Accent</Text>
        <Text tone="success">Success</Text>
        <Text tone="warning">Warning</Text>
        <Text tone="danger">Danger</Text>
      </Row>
    </div>
  );
}
