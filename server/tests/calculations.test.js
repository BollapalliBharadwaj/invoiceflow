import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../services/money.js';
import { item, date } from '../validators/index.js';
const line = (quantity, unit_price) => ({ description: 'Service', quantity, unit_price });
test('Assignment invoice totals INR 35,400', () => {
  const r = calculate([line('1', '25000'), line('1', '5000')], '18');
  assert.deepEqual([r.subtotal, r.tax_amount, r.total], ['30000.00', '5400.00', '35400.00']);
});
test('Round each line half-up, discount before tax, keep exact decimal cents', () => {
  const r = calculate([line('0.125', '1'), line('1', '10.10')], '18', '1.23');
  assert.deepEqual(
    [r.items[0].amount, r.subtotal, r.tax_amount, r.total],
    ['0.13', '10.23', '1.62', '10.62'],
  );
  assert.equal(calculate([line('1', '0.10'), line('1', '0.20')]).total, '0.30');
});
test('Reject excess discounts, zero totals, overflow and unsupported precision', () => {
  assert.throws(() => calculate([line('1', '10')], '0', '11'));
  assert.throws(() => calculate([line('1', '0')]));
  assert.throws(() => calculate([line('9999999', '999999999999')]));
  assert.equal(item.safeParse(line('1', '0.001')).success, false);
  assert.equal(date.safeParse('2025-02-29').success, false);
});
