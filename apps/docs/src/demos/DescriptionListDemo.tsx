import { DescriptionList } from "@acme/ui";

export function DescriptionListDemo() {
  return (
    <DescriptionList
      layout="horizontal"
      items={[
        { id: "owner", term: "Owner", description: "Grace Hopper" },
        { id: "region", term: "Region", description: "us-west-2" },
        { id: "tier", term: "Tier", description: "Production" },
      ]}
    />
  );
}
