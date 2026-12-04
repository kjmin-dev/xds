import { Link, Text } from "@acme/ui";
import { useState } from "react";
import { Row } from "./layout.tsx";

export function LinkDemo() {
  const [opened, setOpened] = useState("Nothing opened yet.");
  return (
    <div className="flex flex-col gap-3">
      <Text>
        By signing up you agree to the{" "}
        <Link onPress={() => setOpened("Opened the terms.")}>terms of service</Link> and the{" "}
        <Link href="https://example.com/privacy" external>
          privacy policy
        </Link>
        .
      </Text>
      <Row>
        <Link href="#top">Back to the top</Link>
        <Link href="#top" disabled>
          Not available yet
        </Link>
      </Row>
      <Text variant="detail" tone="secondary">
        {opened}
      </Text>
    </div>
  );
}
