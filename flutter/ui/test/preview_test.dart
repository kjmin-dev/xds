import 'dart:convert';
import 'dart:io';

import 'package:acme_ui/preview.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('the preview shows every Flutter component of the contract once', () {
    final contract = jsonDecode(
      File('../../design/components.json').readAsStringSync(),
    ) as Map<String, Object?>;
    final components = {
      for (final raw in contract['components']! as List<Object?>)
        if (raw case {
          'name': final String name,
          'clients': {'dart-flutter': _},
        })
          name,
    };
    final shown = [for (final section in previewSections) ...section.$3];
    expect(shown.toSet().length, shown.length, reason: 'shown twice');
    // The reference images are of what is listed here, so a component missing from the list has
    // none and no other test says so.
    expect(shown.toSet(), components);
  });
}
