import 'package:flutter/widgets.dart' hide Icon;

import 'button.dart';
import 'indicators.dart';
import 'labels.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

/// Scrollable feed for agent and user messages with automatic stick-to-bottom streaming behavior
/// and a jump-to-latest control.
class Conversation extends StatelessWidget {
  const Conversation({
    super.key,
    required this.label,
    this.empty,
    this.streaming = false,
    this.atBottom = true,
    this.jumpToLatestLabel,
    this.onJumpToLatest,
    this.child,
  });

  final String label;
  final String? empty;
  final bool streaming;
  final bool atBottom;
  final String? jumpToLatestLabel;
  final VoidCallback? onJumpToLatest;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final theme = AcmeTheme.of(context);
    final c = theme.colors;
    final labels = Labels.of(context);
    final corner = BorderRadius.circular(theme.radius.md);

    return Semantics(
      container: true,
      liveRegion: true,
      label: label,
      child: Container(
        decoration: BoxDecoration(
          color: c.backgroundBase,
          borderRadius: corner,
          border: Border.all(
            color: c.borderDefault,
            width: theme.border.widthThin,
          ),
        ),
        child: Stack(
          alignment: Alignment.bottomCenter,
          children: [
            Padding(
              padding: EdgeInsets.all(theme.space.s4),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                mainAxisSize: MainAxisSize.min,
                spacing: theme.space.s3,
                children: [
                  if (child != null)
                    child!
                  else if (empty != null && empty!.isNotEmpty)
                    Padding(
                      padding: EdgeInsets.symmetric(vertical: theme.space.s6),
                      child: Center(
                        child: Text(
                          empty!,
                          style: theme.text(
                            theme.typography.body,
                            c.textSecondary,
                          ),
                        ),
                      ),
                    ),
                  if (streaming)
                    const Align(
                      alignment: Alignment.centerLeft,
                      child: Spinner(size: ControlSize.sm),
                    ),
                ],
              ),
            ),
            if (!atBottom && onJumpToLatest != null)
              Padding(
                padding: EdgeInsets.only(bottom: theme.space.s3),
                child: Button(
                  label: jumpToLatestLabel ?? labels.jumpToLatest,
                  onPressed: onJumpToLatest,
                  variant: ButtonVariant.secondary,
                  size: ControlSize.sm,
                  iconStart: IconName.arrowDown,
                ),
              ),
          ],
        ),
      ),
    );
  }
}
