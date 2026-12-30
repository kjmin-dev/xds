import {
  AlertDialog,
  Button,
  CommandPalette,
  Dialog,
  Drawer,
  HoverCard,
  Menu,
  Popover,
  type QueuedToast,
  Text,
  Toast,
  ToastQueue,
  Tooltip,
} from "@acme/ui-nsh";
import { signal } from "nsh";
import { input } from "../../theme.ts";
import { Row, SectionCard } from "../SectionCard.tsx";

export function Overlays() {
  const dialog = signal(false);
  const alert = signal(false);
  const drawer = signal(false);
  const palette = signal(false);
  const popover = signal(false);
  const toast = signal(true);
  const chosen = signal("Nothing chosen yet");
  const queue = signal<QueuedToast[]>([
    { id: "build", message: "Build finished", tone: "success" },
  ]);
  // A drawer, a command palette, a hover card and a tooltip are a window's, which the
  // contract keeps for the pointer clients.
  const pointer = () => input() === "pointer";
  return (
    <SectionCard
      title="Overlays & Feedback"
      description={
        pointer()
          ? "Dialog, AlertDialog, Drawer, Popover, HoverCard, Menu, Tooltip, CommandPalette, and Toast."
          : "Dialog, AlertDialog, Popover and Menu as bottom sheets, and Toast."
      }
    >
      <Row>
        <Button variant="secondary" onPress={() => dialog.set(true)}>
          Open Dialog
        </Button>
        <Button variant="danger" onPress={() => alert.set(true)}>
          Alert Dialog
        </Button>
        {pointer() ? (
          <Button variant="secondary" onPress={() => drawer.set(true)}>
            Open Drawer
          </Button>
        ) : null}
        {pointer() ? (
          <Button variant="secondary" onPress={() => palette.set(true)}>
            Command Palette
          </Button>
        ) : null}
        <Popover
          title="Details"
          trigger={<Button variant="ghost">Popover</Button>}
          open={popover()}
          onOpenChange={(event) => popover.set(event.value)}
        >
          <Text>Anchored popover content.</Text>
        </Popover>
        {pointer() ? (
          <HoverCard trigger={<Button variant="ghost">HoverCard</Button>}>
            <Text>Hover preview details.</Text>
          </HoverCard>
        ) : null}
        <Menu
          label="Actions"
          trigger={<Button variant="secondary">Menu</Button>}
          items={[
            { value: "rename", label: "Rename", icon: "pencil" },
            { value: "duplicate", label: "Duplicate", icon: "copy" },
            { value: "archive", label: "Archive", icon: "folder", disabled: true },
            {
              label: "Share",
              icon: "share-2",
              items: [
                { value: "copy-link", label: "Copy the link" },
                { separator: true },
                {
                  label: "Send to",
                  items: [
                    { value: "team", label: "The team" },
                    { value: "everyone", label: "Everyone" },
                  ],
                },
              ],
            },
            { separator: true },
            { value: "delete", label: "Delete", icon: "trash", danger: true },
          ]}
          onSelect={(event) => chosen.set(`Chose ${event.value}`)}
        />
        {pointer() ? (
          <Tooltip label="Helpful tip">
            <Button variant="ghost">Tooltip</Button>
          </Tooltip>
        ) : null}
      </Row>
      <Text variant="detail" tone="secondary">
        {chosen()}
      </Text>
      <Toast open={toast()} duration={0} message="Changes saved" onClose={() => toast.set(false)} />
      <Toast duration={0} tone="info" message="The report is on its way" />
      <Toast duration={0} tone="success" message="The report was sent" />
      <Toast duration={0} tone="warning" message="The report has no title" />
      <Toast duration={0} tone="danger" message="The report was not sent" />
      <ToastQueue
        toasts={queue()}
        onClose={(event) => queue.set(queue().filter((item) => item.id !== event.value))}
      />
      <Dialog
        open={dialog()}
        title="Confirm update"
        description="Review changes before publishing."
        onClose={() => dialog.set(false)}
        actions={<Button onPress={() => dialog.set(false)}>Got it</Button>}
      >
        <Text tone="secondary">Nothing is published until you confirm.</Text>
      </Dialog>
      <AlertDialog
        open={alert()}
        title="Delete workspace"
        description="This action cannot be undone."
        tone="danger"
        onCancel={() => alert.set(false)}
        onConfirm={() => alert.set(false)}
      />
      {pointer() ? (
        <Drawer
          open={drawer()}
          title="Inspector"
          description="Slide-over properties panel."
          onClose={() => drawer.set(false)}
        >
          <Text>Inspector body</Text>
        </Drawer>
      ) : null}
      {pointer() ? (
        <CommandPalette
          open={palette()}
          commands={[
            { id: "new", label: "New File", shortcut: "Cmd+N" },
            { id: "save", label: "Save All", shortcut: "Cmd+S" },
          ]}
          onOpenChange={(event) => palette.set(event.value)}
          onSelect={(event) => chosen.set(`Ran ${event.value}`)}
        />
      ) : null}
    </SectionCard>
  );
}
