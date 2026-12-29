import {
  Badge,
  Breadcrumb,
  Button,
  Pagination,
  Sidebar,
  Splitter,
  Steps,
  Table,
  Tabs,
  Text,
  TreeView,
} from "@acme/ui-nsh";
import { signal, View } from "nsh";
import { input } from "../../theme.ts";
import { SectionCard } from "../SectionCard.tsx";

const PANELS: Record<string, string> = {
  overview: "Overview panel",
  tokens: "Tokens panel",
  perf: "One Rust implementation under both front ends",
};

const SERVICE_TONES: Record<string, "success" | "danger" | "neutral"> = {
  Running: "success",
  Failing: "danger",
};

export function Navigation() {
  const tab = signal("overview");
  const page = signal(2);
  const step = signal(1);
  const place = signal("design");
  const sizes = signal<number[]>([]);
  const expanded = signal(["root"]);
  const selected = signal<string[]>([]);
  const crumb = signal("ts-nsh");
  // The parts of a desktop's window, which the contract keeps for the pointer clients.
  const pointer = () => input() === "pointer";
  return (
    <SectionCard
      title="Navigation & Data"
      description={
        pointer()
          ? "Tabs, Breadcrumb, Pagination, Steps, Sidebar, Splitter, virtualized Table, and TreeView."
          : "Tabs, Breadcrumb, Pagination, Steps, and virtualized Table."
      }
    >
      <Tabs
        label="Sections"
        items={[
          { value: "overview", label: "Overview" },
          { value: "tokens", label: "Tokens" },
          { value: "perf", label: "Performance" },
        ]}
        value={tab()}
        onChange={(event) => tab.set(event.value)}
        renderItem={(value) => <Text>{PANELS[value] ?? ""}</Text>}
      />
      <Breadcrumb
        label="Trail"
        items={[
          { label: "Workspace", value: "workspace" },
          { label: "Clients", value: "clients" },
          { label: crumb() },
        ]}
        onPress={(event) => crumb.set(`ts-nsh (from ${event.value})`)}
      />
      <Pagination count={10} value={page()} onChange={(event) => page.set(event.value)} />
      <Steps
        label="Release"
        steps={[{ title: "Tokens" }, { title: "Components" }, { title: "Verify" }]}
        value={step()}
        onChange={(event) => step.set(event.value)}
      />
      {pointer() ? (
        <Sidebar
          label="Places"
          sections={[
            {
              items: [
                { value: "home", label: "Home", icon: "bookmark" },
                { value: "design", label: "Design", icon: "palette" },
              ],
            },
          ]}
          value={place()}
          onChange={(event) => place.set(event.value)}
        />
      ) : null}
      {pointer() ? (
        <View style={{ height: 100 }}>
          <Splitter
            label="Panes"
            panels={[{}, {}]}
            sizes={sizes()}
            onSizesChange={(event) => sizes.set(event.value)}
            renderPanel={(index) => <Text>{index === 0 ? "Left pane" : "Right pane"}</Text>}
          />
        </View>
      ) : null}
      <Table
        label="Components"
        columns={[
          { id: "name", label: "Component", sortable: true },
          { id: "kind", label: "Category" },
        ]}
        rows={[
          { id: "r1", cells: ["Button", "Action"] },
          { id: "r2", cells: ["Table", "Data"] },
        ]}
      />
      <Table
        label="Clients"
        selectable
        stickyFirstColumn
        resizableColumns
        columns={["Client", "Language", "Input", "Registry"].map((label) => ({
          id: label.toLowerCase(),
          label,
          width: 220,
          sortable: true,
        }))}
        rows={[
          ["React", "TypeScript", "Pointer", "npm"],
          ["Compose", "Kotlin", "Touch", "Maven Central"],
          ["Flutter", "Dart", "Touch", "pub.dev"],
          ["Native Shell", "Rust", "Pointer and touch", "crates.io"],
        ].map((cells) => ({ id: cells[0] ?? "", cells }))}
      />
      <Table
        label="Services"
        reorderableColumns
        pressableRows
        columns={[
          { id: "name", label: "Service" },
          { id: "state", label: "State", custom: true },
          { id: "action", label: "Action", custom: true, minWidth: 120 },
        ]}
        rows={[
          ["Gateway", "Running", ""],
          ["Mail", "Stopped", ""],
          ["Search", "Failing", ""],
        ].map((cells) => ({ id: cells[0] ?? "", cells }))}
        renderCell={(cell) =>
          cell.column === "state" ? (
            <Badge tone={SERVICE_TONES[cell.value] ?? "neutral"} dot>
              {cell.value}
            </Badge>
          ) : (
            <Button size="sm">Restart</Button>
          )
        }
      />
      {pointer() ? (
        <TreeView
          label="Crates"
          nodes={[
            {
              id: "root",
              label: "crates",
              icon: "folder",
              children: [
                { id: "tokens", label: "acme-tokens", icon: "file-text" },
                { id: "nsh", label: "acme-ui-nsh", icon: "file-text" },
              ],
            },
          ]}
          expanded={expanded()}
          selected={selected()}
          onExpandedChange={(event) => expanded.set(event.value)}
          onSelectedChange={(event) => selected.set(event.value)}
        />
      ) : null}
    </SectionCard>
  );
}
