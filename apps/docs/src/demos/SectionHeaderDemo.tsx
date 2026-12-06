import { history } from "@acme/tokens/icons";
import { SectionHeader } from "@acme/ui";

export function SectionHeaderDemo() {
  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Continue watching"
        description="Pick up where you left off."
        action={{ label: "See all", onPress: () => {} }}
      />
      <SectionHeader icon={history} title="Recently viewed" level={3} />
    </div>
  );
}
