import { Spinner } from "@acme/ui";
import { Row } from "./layout.tsx";

export function SpinnerDemo() {
  return (
    <Row>
      <Spinner size="sm" />
      <Spinner size="md" label="Loading" />
      <Spinner size="lg" />
    </Row>
  );
}
