import 'dart:ui' show SemanticsRole;

import 'package:flutter/widgets.dart' hide Icon;

import 'badges.dart';
import 'button.dart';
import 'defaults.dart';
import 'labels.dart';
import 'theme.dart';

/// Risk tone of an [AgentApproval].
enum AgentApprovalTone { low, medium, high }

/// Decision state of an [AgentApproval].
enum AgentApprovalStatus { pending, approved, rejected, edited }

/// Inline human-in-the-loop confirmation card for approving, rejecting, or editing a proposed
/// agent action with risk level and status.
class AgentApproval extends StatelessWidget {
  const AgentApproval({
    super.key,
    required this.title,
    this.description,
    this.tone,
    this.status = AgentApprovalStatus.pending,
    this.details,
    this.approveLabel,
    this.rejectLabel,
    this.editLabel,
    this.onApprove,
    this.onReject,
    this.onEdit,
  });

  final String title;
  final String? description;
  final AgentApprovalTone? tone;
  final AgentApprovalStatus status;
  final String? details;
  final String? approveLabel;
  final String? rejectLabel;
  final String? editLabel;
  final VoidCallback? onApprove;
  final VoidCallback? onReject;
  final VoidCallback? onEdit;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final labels = Labels.of(context);
    final resolvedTone =
        tone ??
        Defaults.of(context).agentApproval.tone ??
        AgentApprovalTone.medium;
    final corner = BorderRadius.circular(theme.radius.md);

    final accentColor = switch (resolvedTone) {
      AgentApprovalTone.low => c.approvalLow,
      AgentApprovalTone.medium => c.approvalMedium,
      AgentApprovalTone.high => c.approvalHigh,
    };

    final badgeTone = switch (status) {
      AgentApprovalStatus.pending => switch (resolvedTone) {
        AgentApprovalTone.low => BadgeTone.accent,
        AgentApprovalTone.medium => BadgeTone.warning,
        AgentApprovalTone.high => BadgeTone.danger,
      },
      AgentApprovalStatus.approved => BadgeTone.success,
      AgentApprovalStatus.rejected => BadgeTone.danger,
      AgentApprovalStatus.edited => BadgeTone.accent,
    };

    final statusLabel = switch (status) {
      AgentApprovalStatus.pending => labels.statusPending,
      AgentApprovalStatus.approved => labels.approved,
      AgentApprovalStatus.rejected => labels.rejected,
      AgentApprovalStatus.edited => labels.edited,
    };

    final riskLabel = switch (resolvedTone) {
      AgentApprovalTone.low => labels.riskLow,
      AgentApprovalTone.medium => labels.riskMedium,
      AgentApprovalTone.high => labels.riskHigh,
    };

    final monoStyle = theme
        .text(theme.typography.detail, c.textPrimary)
        .copyWith(
          fontFamily: theme.font.familyMono.firstOrNull,
          fontFamilyFallback: theme.font.familyMono.length > 1
              ? theme.font.familyMono.sublist(1)
              : null,
        );

    return Semantics(
      container: true,
      explicitChildNodes: true,
      role: SemanticsRole.region,
      label: title,
      child: Container(
        padding: EdgeInsets.all(theme.space.s4),
        decoration: BoxDecoration(
          color: c.backgroundSurface,
          borderRadius: corner,
          border: Border.all(
            color: c.borderDefault,
            width: theme.border.widthThin,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          spacing: theme.space.s3,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Row(
                    spacing: theme.space.s2,
                    children: [
                      Container(
                        width: theme.space.s2,
                        height: theme.space.s2,
                        decoration: BoxDecoration(
                          color: accentColor,
                          shape: BoxShape.circle,
                        ),
                      ),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              title,
                              style: theme.text(
                                theme.typography.bodyStrong,
                                c.textPrimary,
                              ),
                            ),
                            Text(
                              riskLabel,
                              style: theme.text(
                                theme.typography.footnote,
                                c.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                SizedBox(width: theme.space.s2),
                Semantics(
                  container: true,
                  // The decision is news; that one is awaited is not.
                  liveRegion: status != AgentApprovalStatus.pending,
                  child: Badge(label: statusLabel, tone: badgeTone),
                ),
              ],
            ),
            if (description != null && description!.isNotEmpty)
              Text(
                description!,
                style: theme.text(theme.typography.body, c.textSecondary),
              ),
            if (details != null && details!.isNotEmpty)
              Container(
                padding: EdgeInsets.all(theme.space.s3),
                decoration: BoxDecoration(
                  color: c.backgroundBase,
                  borderRadius: BorderRadius.circular(theme.radius.sm),
                  border: Border.all(
                    color: c.borderDefault,
                    width: theme.border.widthThin,
                  ),
                ),
                child: Text(details!, style: monoStyle),
              ),
            if (status == AgentApprovalStatus.pending)
              Wrap(
                spacing: theme.space.s2,
                runSpacing: theme.space.s2,
                children: [
                  if (onApprove != null)
                    Button(
                      label: approveLabel ?? labels.approve,
                      onPressed: onApprove,
                      variant: ButtonVariant.primary,
                      size: ControlSize.sm,
                    ),
                  if (onEdit != null)
                    Button(
                      label: editLabel ?? labels.edit,
                      onPressed: onEdit,
                      variant: ButtonVariant.secondary,
                      size: ControlSize.sm,
                    ),
                  if (onReject != null)
                    Button(
                      label: rejectLabel ?? labels.reject,
                      onPressed: onReject,
                      variant: resolvedTone == AgentApprovalTone.high
                          ? ButtonVariant.danger
                          : ButtonVariant.ghost,
                      size: ControlSize.sm,
                    ),
                ],
              ),
          ],
        ),
      ),
    );
  }
}
