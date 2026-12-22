import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { Button } from "./Button.tsx";
import { useDefaults } from "./defaults.ts";
import { type ComponentLabels, useLabels } from "./labels.ts";
import { PartText as Text } from "./Text.tsx";
import { type Colors, themed, useColors } from "./theme.ts";

export type AgentApprovalTone = "low" | "medium" | "high";
export type AgentApprovalStatus = "pending" | "approved" | "rejected" | "edited";

export type AgentApprovalProps = {
  title: string;
  description?: string;
  tone?: AgentApprovalTone;
  status?: AgentApprovalStatus;
  details?: string;
  approveLabel?: string;
  rejectLabel?: string;
  editLabel?: string;
  onApprove?: () => void;
  onReject?: () => void;
  onEdit?: () => void;
  style?: StyleProp<ViewStyle>;
};

function toneColor(colors: Colors, tone: AgentApprovalTone): string {
  switch (tone) {
    case "low":
      return colors.approvalLow;
    case "medium":
      return colors.approvalMedium;
    case "high":
      return colors.approvalHigh;
  }
}

function statusPalette(
  colors: Colors,
  status: AgentApprovalStatus,
): { background: string; text: string } {
  switch (status) {
    case "approved":
      return { background: colors.statusSuccessSubtle, text: colors.statusSuccess };
    case "rejected":
      return { background: colors.statusDangerSubtle, text: colors.statusDanger };
    case "edited":
      return { background: colors.statusInfoSubtle, text: colors.statusInfo };
    case "pending":
      return { background: colors.badgeNeutralBackground, text: colors.badgeNeutralText };
  }
}

function badgeLabel(
  labels: ComponentLabels,
  status: AgentApprovalStatus,
  tone: AgentApprovalTone,
): string {
  switch (status) {
    case "approved":
      return labels.approved;
    case "rejected":
      return labels.rejected;
    case "edited":
      return labels.edited;
    case "pending":
      return { low: labels.riskLow, medium: labels.riskMedium, high: labels.riskHigh }[tone];
  }
}

const useStyles = themed(({ border, radius, space }) =>
  StyleSheet.create({
    root: {
      borderWidth: border.width.thin,
      borderStartWidth: border.width.thick,
      borderRadius: radius.md,
      padding: space[3],
      gap: space[2],
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space[2],
    },
    title: {
      flex: 1,
    },
    badge: {
      paddingHorizontal: space[2],
      paddingVertical: space["0_5"],
      borderRadius: radius.full,
    },
    details: {
      borderWidth: border.width.thin,
      borderRadius: radius.sm,
      padding: space[2],
    },
    actions: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: space[2],
      marginTop: space[1],
    },
  }),
);

export function AgentApproval({
  title,
  description,
  tone: givenTone,
  status = "pending",
  details,
  approveLabel: givenApproveLabel,
  rejectLabel: givenRejectLabel,
  editLabel: givenEditLabel,
  onApprove,
  onReject,
  onEdit,
  style,
}: AgentApprovalProps) {
  const defaults = useDefaults("AgentApproval");
  const tone = givenTone ?? defaults.tone ?? "low";
  const labels = useLabels();
  const approveLabel = givenApproveLabel ?? labels.approve;
  const rejectLabel = givenRejectLabel ?? labels.reject;
  const editLabel = givenEditLabel ?? labels.edit;
  const styles = useStyles();
  const colors = useColors();

  const accent = toneColor(colors, tone);
  const badge = statusPalette(colors, status);
  const badgeText = badgeLabel(labels, status, tone);
  const hasActions = status === "pending" && Boolean(onApprove || onEdit || onReject);

  return (
    <View
      accessibilityLabel={title}
      style={[
        styles.root,
        {
          backgroundColor: colors.backgroundSurface,
          borderColor: colors.borderDefault,
          borderStartColor: accent,
        },
        style,
      ]}
    >
      <View style={styles.header}>
        <Text variant="body-strong" style={styles.title}>
          {title}
        </Text>
        <View
          accessibilityLiveRegion={status === "pending" ? "none" : "polite"}
          style={[
            styles.badge,
            {
              backgroundColor: status === "pending" ? colors.backgroundBase : badge.background,
            },
          ]}
        >
          <Text
            variant="footnote"
            tone="inherit"
            style={{ color: status === "pending" ? accent : badge.text }}
          >
            {badgeText}
          </Text>
        </View>
      </View>
      {description ? (
        <Text variant="detail" tone="secondary">
          {description}
        </Text>
      ) : null}
      {details ? (
        <View
          style={[
            styles.details,
            {
              backgroundColor: colors.backgroundBase,
              borderColor: colors.borderDefault,
            },
          ]}
        >
          <Text variant="detail">{details}</Text>
        </View>
      ) : null}
      {hasActions ? (
        <View style={styles.actions}>
          {onApprove ? (
            <Button
              variant={tone === "high" ? "danger" : "primary"}
              size="sm"
              label={approveLabel}
              onPress={onApprove}
            />
          ) : null}
          {onEdit ? (
            <Button variant="secondary" size="sm" label={editLabel} onPress={onEdit} />
          ) : null}
          {onReject ? (
            <Button variant="ghost" size="sm" label={rejectLabel} onPress={onReject} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
