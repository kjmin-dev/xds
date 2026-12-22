import 'package:flutter/widgets.dart' hide Icon;

import 'button.dart';
import 'labels.dart';
import 'status_dot.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Author role of a [Message].
enum MessageRole { user, assistant, system }

/// Feedback value recorded on a [Message].
enum MessageFeedback { up, down }

/// Renders a single conversation message with role-specific styling, streaming indicator, branch
/// navigation, and copy/regenerate/feedback actions.
class Message extends StatelessWidget {
  const Message({
    super.key,
    required this.role,
    required this.content,
    this.author,
    this.timestamp,
    this.streaming = false,
    this.branchIndex,
    this.branchCount,
    this.feedback,
    this.child,
    this.onBranchChanged,
    this.onCopy,
    this.onRegenerate,
    this.onFeedback,
  });

  final MessageRole role;
  final String content;
  final String? author;
  final String? timestamp;
  final bool streaming;
  final int? branchIndex;
  final int? branchCount;
  final MessageFeedback? feedback;
  final Widget? child;
  final ValueChanged<int>? onBranchChanged;
  final VoidCallback? onCopy;
  final VoidCallback? onRegenerate;
  final ValueChanged<MessageFeedback>? onFeedback;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final labels = Labels.of(context);
    final corner = BorderRadius.circular(theme.radius.md);

    final bgColor = switch (role) {
      MessageRole.user => c.messageUserBg,
      MessageRole.assistant => c.messageAssistantBg,
      MessageRole.system => c.backgroundBase,
    };
    final textColor = switch (role) {
      MessageRole.user => c.messageUserText,
      MessageRole.assistant => c.messageAssistantText,
      MessageRole.system => c.textSecondary,
    };

    final hasBranches =
        branchIndex != null && branchCount != null && branchCount! > 1;
    final hasActions =
        hasBranches ||
        onCopy != null ||
        onRegenerate != null ||
        onFeedback != null;

    return Container(
      padding: EdgeInsets.all(theme.space.s3),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: corner,
        border: Border.all(
          color: c.borderDefault,
          width: theme.border.widthThin,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        spacing: theme.space.s2,
        children: [
          if ((author != null && author!.isNotEmpty) ||
              (timestamp != null && timestamp!.isNotEmpty) ||
              streaming)
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  spacing: theme.space.s2,
                  children: [
                    if (author != null && author!.isNotEmpty)
                      Text(
                        author!,
                        style: theme.text(theme.typography.label, textColor),
                      ),
                    if (streaming)
                      const StatusDot(
                        tone: StatusDotTone.accent,
                        size: StatusDotSize.sm,
                        pulse: true,
                      ),
                  ],
                ),
                if (timestamp != null && timestamp!.isNotEmpty)
                  Text(
                    timestamp!,
                    style: theme.text(
                      theme.typography.footnote,
                      c.textSecondary,
                    ),
                  ),
              ],
            ),
          if (content.isNotEmpty)
            Text(content, style: theme.text(theme.typography.body, textColor)),
          ?child,
          if (hasActions)
            Wrap(
              spacing: theme.space.s1,
              runSpacing: theme.space.s1,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                if (hasBranches && onBranchChanged != null) ...[
                  IconButton(
                    icon: IconName.chevronLeft,
                    label: labels.previousBranch,
                    onPressed: branchIndex! > 0
                        ? () => onBranchChanged!(branchIndex! - 1)
                        : null,
                    disabled: branchIndex! <= 0,
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                  ),
                  Text(
                    '${branchIndex! + 1}/$branchCount',
                    style: theme.text(
                      theme.typography.footnote,
                      c.textSecondary,
                    ),
                  ),
                  IconButton(
                    icon: IconName.chevronRight,
                    label: labels.nextBranch,
                    onPressed: branchIndex! < branchCount! - 1
                        ? () => onBranchChanged!(branchIndex! + 1)
                        : null,
                    disabled: branchIndex! >= branchCount! - 1,
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                  ),
                ],
                if (onCopy != null)
                  IconButton(
                    icon: IconName.copy,
                    label: labels.copy,
                    onPressed: onCopy,
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                  ),
                if (onRegenerate != null)
                  IconButton(
                    icon: IconName.rotateCcw,
                    label: labels.regenerate,
                    onPressed: onRegenerate,
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                  ),
                if (onFeedback != null) ...[
                  IconButton(
                    icon: IconName.thumbsUp,
                    label: labels.helpful,
                    onPressed: () => onFeedback!(MessageFeedback.up),
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                    selected: feedback == MessageFeedback.up,
                  ),
                  IconButton(
                    icon: IconName.thumbsDown,
                    label: labels.notHelpful,
                    onPressed: () => onFeedback!(MessageFeedback.down),
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                    selected: feedback == MessageFeedback.down,
                  ),
                ],
              ],
            ),
        ],
      ),
    );
  }
}
