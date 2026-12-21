import { AppShell, Text } from "@acme/ui";

export function AppShellDemo() {
  return (
    <div style={{ maxWidth: 520 }}>
      <AppShell title="Workspace">
        <div style={{ padding: 16 }}>
          <Text tone="secondary">Main workspace content inside AppShell.</Text>
        </div>
      </AppShell>
    </div>
  );
}
