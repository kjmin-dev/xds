import 'package:acme_ui/src/menus.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('a time is read only as HH:MM on a 24-hour clock', () {
    expect(parseTime('09:30'), 570);
    expect(parseTime('23:59'), 1439);
    expect(parseTime('24:00'), isNull);
    expect(parseTime('9:30'), isNull);
    expect(isoTime(570), '09:30');
  });

  test('the times run from min to max, a step apart', () {
    expect(timeMinutes(min: '08:00', max: '10:00', step: 45), [480, 525, 570]);
    expect(timeMinutes().length, 48);
    expect(timeMinutes(step: 0).length, 48);
  });

  test('a chosen time off the steps is offered in its place', () {
    expect(timeMinutes(min: '09:00', max: '10:00', value: '09:10'), [
      540,
      550,
      570,
      600,
    ]);
  });
}
