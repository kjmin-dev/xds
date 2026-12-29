import {
  chevronDown,
  copy,
  ellipsis,
  folder,
  info,
  pencil,
  pin,
  share2,
  trash,
} from "@acme/tokens/icons";
import {
  // keep-sorted start case=no ignore_prefixes=type
  Button,
  IconButton,
  Menu,
  Popover,
  Text,
  // keep-sorted end
} from "@acme/ui-native";
import { useState } from "react";
import { View } from "react-native";
import { Section, useLayout } from "./Section.tsx";

/** `openMenu` and `openPopover` open the first of each at first, for a script that cannot tap. */
export function MenuSection({
  openMenu,
  openPopover,
}: {
  openMenu: boolean;
  openPopover: boolean;
}) {
  const layout = useLayout();
  const [pinned, setPinned] = useState(true);
  return (
    <Section title="Menu">
      <View style={layout.row}>
        <Menu
          label="Report"
          defaultOpen={openMenu}
          trigger={<Button iconEnd={chevronDown} label="Actions" />}
          items={[
            { label: "Rename", icon: pencil, onSelect: () => {} },
            { label: "Duplicate", icon: copy, onSelect: () => {} },
            { label: "Pinned", icon: pin, selected: pinned, onSelect: () => setPinned(!pinned) },
            { type: "separator" },
            {
              label: "Share",
              icon: share2,
              items: [
                { label: "Copy the link", onSelect: () => {} },
                { type: "separator" },
                {
                  label: "Send to",
                  items: [
                    { label: "The team", onSelect: () => {} },
                    { label: "Everyone", onSelect: () => {} },
                  ],
                },
              ],
            },
            { label: "Archive", icon: folder, disabled: true, onSelect: () => {} },
            { label: "Delete", icon: trash, danger: true, onSelect: () => {} },
          ]}
        />
        <Menu
          triggerMode="context"
          label="File actions"
          trigger={<Button label="Hold for actions" />}
          items={[{ label: "Pin", onSelect: () => setPinned(true) }]}
        />
        <Menu
          label="Sort by"
          align="end"
          trigger={<IconButton icon={ellipsis} label="Sort by" />}
          items={[
            { label: "Name", selected: true, onSelect: () => {} },
            { label: "Date", onSelect: () => {} },
            { label: "Size", onSelect: () => {} },
          ]}
        />
      </View>
      <View style={layout.row}>
        <Popover
          title="Share the report"
          defaultOpen={openPopover}
          trigger={<Button iconStart={share2} label="Share" />}
        >
          <Text variant="detail" tone="secondary">
            Everyone with the link can read the report. No one can change it.
          </Text>
          <Button variant="primary" label="Copy the link" />
        </Popover>
        <Popover
          title="Due dates"
          trigger={<IconButton icon={info} label="About due dates" variant="secondary" />}
        >
          <Text variant="detail" tone="secondary">
            A report is due at the end of the Friday it is for.
          </Text>
        </Popover>
      </View>
    </Section>
  );
}
