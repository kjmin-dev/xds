import { BarList } from "@acme/ui";

export function BarListDemo() {
  return (
    <div style={{ maxWidth: 420 }}>
      <BarList
        label="Traffic sources"
        sort
        items={[
          { id: "direct", label: "Direct", value: 456, formattedValue: "456" },
          { id: "search", label: "Search", value: 320, formattedValue: "320" },
          { id: "referral", label: "Referral", value: 184, formattedValue: "184" },
          { id: "social", label: "Social", value: 92, formattedValue: "92" },
        ]}
      />
    </div>
  );
}
