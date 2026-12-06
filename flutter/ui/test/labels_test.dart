import 'package:acme_ui/acme_ui.dart';
import 'package:acme_ui/preview.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('built-in locale presets resolve BCP-47 tags and writing direction', () {
    expect(LabelLocale.fromTag('ko-KR'), LabelLocale.ko);
    expect(LabelLocale.fromTag('ja_JP'), LabelLocale.ja);
    expect(LabelLocale.fromTag('zh-CN'), LabelLocale.zhHans);
    expect(LabelLocale.fromTag('zh-TW'), LabelLocale.en);
    expect(LabelLocale.fromTag('ar-SA'), LabelLocale.ar);
    expect(LabelLocale.fromTag('unknown'), LabelLocale.en);

    expect(directionForLocale('ar-EG'), TextDirection.rtl);
    expect(directionForLocale('ko-KR'), TextDirection.ltr);
    expect(BuiltInLabels.forLocale('en'), BuiltInLabels.english);
    expect(BuiltInLabels.forLocale('ko-KR').close, '닫기');
    expect(BuiltInLabels.forLocale('ar-SA').close, 'إغلاق');
    expect(
      ComponentLabels.forFlutterLocale(const Locale('ja', 'JP')).close,
      '閉じる',
    );
  });

  testWidgets('Labels widget applies locale presets with partial overrides', (
    tester,
  ) async {
    BuiltInLabels? observed;
    await tester.pumpWidget(
      Labels(
        locale: 'ko-KR',
        value: const ComponentLabels(dismiss: '숨기기'),
        child: Builder(
          builder: (context) {
            observed = Labels.of(context);
            return const SizedBox();
          },
        ),
      ),
    );
    expect(observed?.close, '닫기');
    expect(observed?.dismiss, '숨기기');
  });

  testWidgets('Labels applyDirection sets RTL Directionality for Arabic', (
    tester,
  ) async {
    TextDirection? observedDir;
    BuiltInLabels? observedLabels;
    await tester.pumpWidget(
      Labels(
        locale: 'ar-SA',
        applyDirection: true,
        child: Builder(
          builder: (context) {
            observedDir = Directionality.of(context);
            observedLabels = Labels.of(context);
            return const SizedBox();
          },
        ),
      ),
    );
    expect(observedDir, TextDirection.rtl);
    expect(observedLabels?.dismiss, 'تجاهل');
  });

  testWidgets('DesignPreview applies ?locale=ar as RTL with Arabic labels', (
    tester,
  ) async {
    await tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: AcmeTheme(
          child: DesignPreview(
            location: Uri.parse('/design?section=banners&locale=ar'),
            onBack: () {},
            onToggleTheme: () {},
          ),
        ),
      ),
    );
    final bannerCtx = tester.element(find.byType(Banner).first);
    expect(Directionality.of(bannerCtx), TextDirection.rtl);
    expect(Labels.of(bannerCtx).dismiss, 'تجاهل');
  });
}
