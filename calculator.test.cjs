const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const core = html.match(/<script id="calculator-core">([\s\S]*?)<\/script>/)[1];
const { calculateShift, hundredths } = vm.runInNewContext(core + '\n;({ calculateShift, hundredths });');
const shift = { gross: '8500', commission: '20', rent: '1500', fuel: '600', hours: '8' };

test('выручка, расходы, чистыми и за час', () => {
  const result = calculateShift(shift);
  assert.deepEqual({ ...result }, { gross: 850000, fee: 170000, fixed: 210000, deductions: 380000, net: 470000, hourly: 58750 });
});
test('запятая, точка и русские разделители тысяч', () => {
  assert.equal(hundredths('8\u202f500,25'), 850025);
  assert.equal(hundredths('7.5'), 750);
  assert.equal(hundredths('1 500'), 150000);
});
test('необязательные поля считаются нулями', () => {
  assert.equal(calculateShift({ gross: '1000', hours: '2' }).hourly, 50000);
});
test('комиссия округляется до целой копейки', () => {
  assert.equal(calculateShift({ gross: '10,05', commission: '10', hours: '1' }).fee, 101);
});
test('другие расходы и отрицательная прибыль', () => {
  const r = calculateShift({ gross: '0', hours: '2', other: '50', rent: '100' });
  assert.equal(r.net, -15000);
  assert.equal(r.hourly, -7500);
});
test('нулевой доход и 100% допустимы', () => {
  assert.equal(calculateShift({ gross: '0', commission: '100', hours: '1' }).net, 0);
  assert.equal(calculateShift({ gross: '123', commission: '100', hours: '1' }).fee, 12300);
});
test('ноль часов и комиссия больше 100% отклоняются', () => {
  assert.deepEqual(Object.keys(calculateShift({ ...shift, hours: '0', commission: '101' }).errors), ['commission', 'hours']);
});
test('отрицательные, буквы и экспонента не считаются', () => {
  for (const bad of ['-2', 'NaN', '2е3', '2e3', '3,141', '1 2']) assert.ok(Number.isNaN(hundredths(bad)), bad);
});
test('пустые обязательные поля и слишком длинная смена', () => {
  assert.deepEqual(Object.keys(calculateShift({}).errors), ['gross', 'hours']);
  assert.ok(calculateShift({ ...shift, hours: '24,01' }).errors.hours);
});
test('результат убытка за очень длинную смену не показывает минус ноль', () => {
  assert.ok(Object.is(calculateShift({ gross: '0', rent: '0,01', hours: '24' }).hourly, 0));
});
