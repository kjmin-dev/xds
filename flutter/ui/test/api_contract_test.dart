import 'dart:convert';
import 'dart:io';

import 'package:analyzer/dart/analysis/utilities.dart';
import 'package:analyzer/dart/ast/ast.dart';
import 'package:flutter_test/flutter_test.dart';

const _clientId = 'dart-flutter';
const _clientInput = 'touch';
const _plumbing = {'key'};

bool _appliesToFlutter(Map<String, Object?> difference) {
  final clients = difference['clients'] as List<Object?>?;
  if (clients != null) return clients.contains(_clientId);
  return difference['input'] == _clientInput;
}

bool _expectedOnFlutter(Map<String, Object?> component, String option) {
  final differences = component['differences'] as List<Object?>?;
  if (differences == null) return true;
  final restrictions = [
    for (final raw in differences)
      if (raw is Map<String, Object?> &&
          raw['kind'] == 'only' &&
          raw['option'] == option &&
          raw['value'] == null)
        raw,
  ];
  return restrictions.isEmpty || restrictions.any(_appliesToFlutter);
}

String _flutterName(String canonical, Map<String, Object?> entry) {
  final names = entry['names'] as Map<String, Object?>?;
  final override = names?[_clientId] as String?;
  if (override != null) return override;
  if (canonical == 'children') return 'child';
  if (canonical == 'onPress') return 'onPressed';
  if (canonical == 'onChange') return 'onChanged';
  if (canonical.startsWith('on') && canonical.endsWith('Change')) {
    return '${canonical}d';
  }
  return canonical;
}

Set<String> _expectedOptions(Map<String, Object?> component) {
  final api = component['api'] as Map<String, Object?>?;
  if (api == null) return {};
  final expected = <String>{};
  for (final section in const ['props', 'events']) {
    final entries = api[section] as Map<String, Object?>?;
    if (entries == null) continue;
    for (final MapEntry(:key, :value) in entries.entries) {
      if (_expectedOnFlutter(component, key)) {
        expected.add(_flutterName(key, value! as Map<String, Object?>));
      }
    }
  }
  return expected;
}

/// Parses every public constructor of [symbol] in [unit] with `package:analyzer`, collecting
/// parameter names and any public named constructor (such as `Select.multiple`).
Set<String> _actualFlutterOptions(CompilationUnit unit, String symbol) {
  final params = <String>{};
  var found = false;
  for (final declaration in unit.declarations) {
    if (declaration is! ClassDeclaration ||
        declaration.namePart.typeName.lexeme != symbol) {
      continue;
    }
    found = true;
    final body = declaration.body;
    if (body is! BlockClassBody) continue;
    for (final member in body.members) {
      if (member is! ConstructorDeclaration) continue;
      final ctorName = member.name?.lexeme;
      if (ctorName != null && ctorName.startsWith('_')) continue;
      if (ctorName != null) params.add(ctorName);
      for (final param in member.parameters.parameters) {
        final name = param.name?.lexeme;
        if (name != null && !_plumbing.contains(name)) {
          params.add(name);
        }
      }
    }
  }
  expect(found, isTrue, reason: 'No class $symbol found');
  return params;
}

void main() {
  test('every Flutter component API matches design/components.json', () {
    final contract = jsonDecode(
      File('../../design/components.json').readAsStringSync(),
    ) as Map<String, Object?>;
    final parsed = <String, CompilationUnit>{};
    final problems = <String>[];

    for (final raw in contract['components']! as List<Object?>) {
      final component = raw! as Map<String, Object?>;
      final clients = component['clients']! as Map<String, Object?>;
      final client = clients[_clientId] as Map<String, Object?>?;
      if (client == null) continue;
      final name = component['name']! as String;
      final source = client['source']! as String;
      final symbol = client['symbol']! as String;

      final unit = parsed.putIfAbsent(source, () {
        final content = File('../../$source').readAsStringSync();
        return parseString(content: content, path: source).unit;
      });

      final expected = _expectedOptions(component);
      final actual = _actualFlutterOptions(unit, symbol);
      final missing = (expected.difference(actual).toList()..sort());
      final extra = (actual.difference(expected).toList()..sort());
      if (missing.isNotEmpty || extra.isNotEmpty) {
        problems.add('$name ($symbol): missing=$missing, extra=$extra');
      }
    }

    expect(
      problems,
      isEmpty,
      reason:
          'Flutter component APIs differ from design/components.json:\n  ${problems.join('\n  ')}',
    );
  });
}
