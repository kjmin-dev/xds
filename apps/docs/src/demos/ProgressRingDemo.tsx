import { ProgressRing } from "@acme/ui";

export function ProgressRingDemo() {
  return (
    <div className="flex flex-wrap items-center gap-6">
      <ProgressRing label="Sync" value={0.35} size="sm" showValue />
      <ProgressRing label="Upload" value={0.65} size="md" showValue />
      <ProgressRing label="Backup" value={0.88} size="lg" showValue />
      <ProgressRing label="Indexing" value={0.5} size="md" />
    </div>
  );
}
