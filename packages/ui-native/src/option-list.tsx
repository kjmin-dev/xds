import { useMemo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { MenuList, MenuRow } from "./Menu.tsx";
import { groupNameHeight } from "./menuRows.ts";
import { CREATE_VALUE, type OptionRow, optionRows } from "./optionRows.ts";
import type { SelectOption } from "./Select.tsx";
// The text of the component's own parts takes nothing from an app's `Defaults`.
import { PartText as Text } from "./Text.tsx";
import { themed, useTheme } from "./theme.ts";

/** The options in the sheet of a Select or a Combobox, under the names of their groups. */
export function OptionList<Value extends string>({
  label,
  options,
  multiple,
  isChosen,
  onChoose,
}: {
  label: string;
  /** In the order of `listedOptions`. */
  options: readonly SelectOption<Value>[];
  multiple: boolean;
  isChosen: (value: Value) => boolean;
  /** Called with the option's place in `options`. The same function for every render. */
  onChoose: (index: number) => void;
}) {
  const rows = useMemo(() => optionRows(options), [options]);
  const styles = useStyles();
  return (
    <MenuList
      role="list"
      label={label}
      rows={rows}
      rowKey={rowKey}
      rowKind={rowKind}
      renderRow={(row) =>
        row.type === "gap" ? (
          <View style={styles.gap} />
        ) : row.type === "name" ? (
          <GroupName name={row.name} />
        ) : (
          <MenuRow
            // The row that creates an option is none to check.
            role={multiple && row.option.value !== CREATE_VALUE ? "checkbox" : "button"}
            label={row.option.label}
            description={row.option.description}
            disabled={row.option.disabled === true}
            selected={isChosen(row.option.value)}
            index={row.index}
            onPress={onChoose}
          />
        )
      }
    />
  );
}

/** A heading, which a screen reader can jump between: native lists have no groups. */
function GroupName({ name }: { name: string }) {
  const styles = useStyles();
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  return (
    <View style={[styles.name, { height: groupNameHeight(theme, fontScale) }]}>
      <Text variant="footnote" tone="secondary" heading numberOfLines={1} style={styles.nameText}>
        {name}
      </Text>
    </View>
  );
}

const rowKey = (row: OptionRow<SelectOption<string>>) => row.key;

// A description wraps as the sheet's width lets it, so its row has to be measured.
const rowKind = (row: OptionRow<SelectOption<string>>) =>
  row.type === "option" ? (row.option.description ? undefined : ("line" as const)) : row.type;

const useStyles = themed(({ space, typography }) =>
  StyleSheet.create({
    gap: {
      height: space[1],
    },
    name: {
      justifyContent: "center",
      paddingHorizontal: space[3],
    },
    nameText: {
      fontWeight: typography.label.fontWeight,
      // A font loaded for each weight has a family for each, too.
      fontFamily: typography.label.fontFamily,
    },
  }),
);
