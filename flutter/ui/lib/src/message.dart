import 'package:flutter/widgets.dart' hide Icon;

import 'arrival.dart';
import 'button.dart';
import 'fields.dart';
import 'labels.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Author role of a [Message].
enum MessageRole { user, assistant, system }

/// Feedback value recorded on a [Message].
enum MessageFeedback { up, down }

/// Renders a single conversation message with role-specific styling, streaming indicator, branch
/// navigation, and copy/regenerate/feedback actions.
class Message extends StatefulWidget {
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
  State<Message> createState() => _MessageState();
}

class _MessageState extends State<Message> {
  bool? _isNew;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _isNew ??= Arrival.of(context);
  }

  @override
  Widget build(BuildContext context) {
    final Message(
      :role,
      :content,
      :timestamp,
      :streaming,
      :branchIndex,
      :branchCount,
      :feedback,
      :child,
      :onBranchChanged,
      :onCopy,
      :onRegenerate,
      :onFeedback,
    ) = widget;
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

    final author = switch (widget.author) {
      final name? when name.isNotEmpty => name,
      _ => switch (role) {
        MessageRole.user => labels.user,
        MessageRole.assistant => labels.assistant,
        MessageRole.system => labels.system,
      },
    };
    final body = theme.text(theme.typography.body, textColor);

    final hasBranches =
        branchIndex != null && branchCount != null && branchCount > 1;
    final hasActions =
        hasBranches ||
        onCopy != null ||
        onRegenerate != null ||
        onFeedback != null;
    final rtl = Directionality.of(context) == TextDirection.rtl;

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
          Row(
            spacing: theme.space.s2,
            children: [
              Expanded(
                child: Semantics(
                  header: true,
                  child: Text(
                    author,
                    style: theme.text(theme.typography.label, textColor),
                  ),
                ),
              ),
              if (timestamp != null && timestamp.isNotEmpty)
                Text(
                  timestamp,
                  style: theme.text(theme.typography.footnote, textColor),
                ),
            ],
          ),
          if (content.isNotEmpty || streaming)
            Semantics(
              container: true,
              // Once it is whole: a screen reader would start over with every word.
              liveRegion: _isNew! && !streaming,
              child: SelectableContent(
                child: Text.rich(
                  TextSpan(
                    text: content,
                    children: [
                      if (streaming)
                        WidgetSpan(
                          alignment: PlaceholderAlignment.middle,
                          child: _Cursor(color: textColor),
                        ),
                    ],
                  ),
                  style: body,
                ),
              ),
            ),
          ?child,
          if (hasActions)
            Wrap(
              spacing: theme.space.s1,
              runSpacing: theme.space.s1,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                if (hasBranches && onBranchChanged != null) ...[
                  IconButton(
                    icon: rtl ? IconName.chevronRight : IconName.chevronLeft,
                    label: labels.previousBranch,
                    onPressed: branchIndex > 0
                        ? () => onBranchChanged(branchIndex - 1)
                        : null,
                    disabled: branchIndex <= 0,
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                  ),
                  Text(
                    '${branchIndex + 1}/$branchCount',
                    style: theme.text(theme.typography.footnote, textColor),
                  ),
                  IconButton(
                    icon: rtl ? IconName.chevronLeft : IconName.chevronRight,
                    label: labels.nextBranch,
                    onPressed: branchIndex < branchCount - 1
                        ? () => onBranchChanged(branchIndex + 1)
                        : null,
                    disabled: branchIndex >= branchCount - 1,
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
                    onPressed: () => onFeedback(MessageFeedback.up),
                    variant: ButtonVariant.ghost,
                    size: ControlSize.sm,
                    selected: feedback == MessageFeedback.up,
                  ),
                  IconButton(
                    icon: IconName.thumbsDown,
                    label: labels.notHelpful,
                    onPressed: () => onFeedback(MessageFeedback.down),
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

/// Shows that more of the message is coming. It pulses, and stays still when less motion was asked
/// for.
class _Cursor extends StatefulWidget {
  const _Cursor({required this.color});
  final Color color;

  @override
  State<_Cursor> createState() => _CursorState();
}

class _CursorState extends State<_Cursor> with SingleTickerProviderStateMixin {
  late final _pulse = AnimationController(vsync: this);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final theme = AcmeTheme.of(context);
    if (theme.reducedMotion) {
      _pulse
        ..stop()
        ..value = 0;
    } else if (!_pulse.isAnimating ||
        _pulse.duration != theme.motion.durationPulse) {
      _pulse
        ..duration = theme.motion.durationPulse
        ..repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    return RepaintBoundary(
      child: FadeTransition(
        opacity: Tween<double>(begin: 1, end: .2).animate(_pulse),
        child: Container(
          margin: EdgeInsetsDirectional.only(start: theme.space.s0_5),
          width: theme.space.s1_5,
          height: theme.space.s4,
          decoration: BoxDecoration(
            color: widget.color,
            borderRadius: BorderRadius.circular(theme.border.widthThick),
          ),
        ),
      ),
    );
  }
}
