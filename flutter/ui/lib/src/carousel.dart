import 'dart:math' as math;

import 'package:flutter/widgets.dart';
import 'package:flutter/rendering.dart';

import 'button.dart';
import 'labels.dart';
import 'theme.dart';
import 'tokens/tokens.g.dart';

class CarouselItem {
  const CarouselItem({
    required this.id,
    required this.label,
    required this.content,
  });
  final String id, label;
  final Widget content;
}

class Carousel extends StatefulWidget {
  const Carousel({
    super.key,
    required this.label,
    required this.items,
    this.index,
    this.loop = false,
    this.showControls = true,
    this.showIndicators = true,
    this.onIndexChanged,
  });
  final String label;
  final List<CarouselItem> items;
  final int? index;
  final bool loop, showControls, showIndicators;
  final ValueChanged<int>? onIndexChanged;
  @override
  State<Carousel> createState() => _CarouselState();
}

class _CarouselState extends State<Carousel> {
  int own = 0;
  final heights = <String, double>{};
  bool moving = false;
  bool get circular => widget.loop && widget.items.length > 1;
  int get offset => circular ? 1 : 0;
  int get last => math.max(0, widget.items.length - 1);
  int get current => (widget.index ?? own).clamp(0, last);
  int logical(int page) =>
      circular ? (page - 1) % widget.items.length : page.clamp(0, last);
  late final PageController controller = PageController(
    initialPage: current + offset,
  );
  @override
  void dispose() {
    controller.dispose();
    super.dispose();
  }

  @override
  void didUpdateWidget(Carousel old) {
    super.didUpdateWidget(old);
    if (old.index != widget.index ||
        old.items.length != widget.items.length ||
        old.loop != widget.loop) {
      scheduleSync();
    }
  }

  void scheduleSync() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) sync();
    });
  }

  Future<void> sync() async {
    if (!controller.hasClients || widget.items.isEmpty) return;
    final page = controller.page ?? current.toDouble();
    final dest = current + offset;
    if ((page - dest).abs() < 0.001) return;
    final t = AcmeTheme.of(context);
    moving = true;
    try {
      if (t.reducedMotion || (circular && (page < 1 || page > last + 1))) {
        controller.jumpToPage(dest);
      } else {
        await controller.animateToPage(
          dest,
          duration: t.motion.durationNormal,
          curve: Curves.easeOut,
        );
      }
    } finally {
      moving = false;
    }
  }

  void choose(int n) {
    if (widget.items.isEmpty) return;
    final next = circular ? n % widget.items.length : n.clamp(0, last);
    if (next != current) {
      if (widget.index == null) setState(() => own = next);
      widget.onIndexChanged?.call(next);
    }
    scheduleSync();
  }

  @override
  Widget build(BuildContext context) {
    final t = AcmeTheme.of(context), labels = Labels.of(context);
    final rtl = Directionality.of(context) == TextDirection.rtl;
    return Semantics(
      container: true,
      label: widget.label,
      explicitChildNodes: true,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (widget.items.isNotEmpty)
            LayoutBuilder(
              builder: (context, box) {
                final slides = widget.items;
                final height = heights[slides[current].id] ?? t.sizes.targetMin;
                return SizedBox(
                  height: height,
                  child: NotificationListener<ScrollEndNotification>(
                    onNotification: (event) {
                      final page = controller.hasClients
                          ? controller.page
                          : null;
                      if (!moving && page != null) {
                        choose(logical(page.round()));
                      }
                      return false;
                    },
                    child: PageView.builder(
                      controller: controller,
                      itemCount: slides.length + 2 * offset,
                      itemBuilder: (context, p) {
                        final item = slides[logical(p)];
                        return OverflowBox(
                          alignment: Alignment.topCenter,
                          minHeight: 0,
                          maxHeight: double.infinity,
                          child: _SlideSize(
                            onHeight: (measured) {
                              if (mounted &&
                                  measured > 0 &&
                                  heights[item.id] != measured) {
                                setState(() => heights[item.id] = measured);
                              }
                            },
                            child: Semantics(
                              container: true,
                              label: item.label,
                              child: item.content,
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                );
              },
            ),
          if (widget.showControls)
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                IconButton(
                  icon: rtl ? IconName.chevronRight : IconName.chevronLeft,
                  label: labels.previousSlide,
                  variant: ButtonVariant.ghost,
                  size: ControlSize.sm,
                  onPressed: () => choose(current - 1),
                  disabled:
                      widget.items.length < 2 || (!circular && current == 0),
                ),
                IconButton(
                  icon: rtl ? IconName.chevronLeft : IconName.chevronRight,
                  label: labels.nextSlide,
                  variant: ButtonVariant.ghost,
                  size: ControlSize.sm,
                  onPressed: () => choose(current + 1),
                  disabled:
                      widget.items.length < 2 || (!circular && current == last),
                ),
              ],
            ),
          if (widget.showIndicators)
            Wrap(
              children: [
                for (var i = 0; i < widget.items.length; i++)
                  Semantics(
                    button: true,
                    label: widget.items[i].label,
                    selected: i == current,
                    child: GestureDetector(
                      onTap: () => choose(i),
                      behavior: HitTestBehavior.opaque,
                      child: SizedBox(
                        width: t.sizes.targetMin,
                        height: t.sizes.targetMin,
                        child: Center(
                          child: Container(
                            width: t.space.s2,
                            height: t.space.s2,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: i == current
                                  ? t.colors.carouselActive
                                  : null,
                              border: Border.all(
                                color: t.colors.carouselInactive,
                                width: t.border.widthThin,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
        ],
      ),
    );
  }
}

/// A page reports the natural height of its actual child after layout.
class _SlideSize extends SingleChildRenderObjectWidget {
  const _SlideSize({required this.onHeight, required super.child});
  final ValueChanged<double> onHeight;
  @override
  RenderObject createRenderObject(BuildContext context) => _SlideBox(onHeight);
  @override
  void updateRenderObject(BuildContext context, _SlideBox box) {
    box.onHeight = onHeight;
  }
}

class _SlideBox extends RenderProxyBox {
  _SlideBox(this.onHeight);
  ValueChanged<double> onHeight;
  @override
  void performLayout() {
    super.performLayout();
    final measured = size.height;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (attached) onHeight(measured);
    });
  }
}
