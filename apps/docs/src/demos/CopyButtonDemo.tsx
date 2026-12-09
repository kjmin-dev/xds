import { CopyButton } from "@acme/ui";

export function CopyButtonDemo() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <CopyButton value="xds doctor" label="Copy command" />
      <CopyButton value="xds doctor" variant="ghost" size="sm" />
    </div>
  );
}
