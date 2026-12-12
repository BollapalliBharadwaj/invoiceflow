import Decimal from 'decimal.js';
import { fail } from '../middleware/errors.js';
export const D = Decimal.clone({ precision: 42, rounding: Decimal.ROUND_HALF_UP });
const round = (n) => n.toDecimalPlaces(2);
export function calculate(items, taxRate = '0', fixedDiscount = '0') {
  const lines = items.map((i) => ({ ...i, amount: round(new D(i.quantity).times(i.unit_price)).toFixed(2) }));
  const subtotal = lines.reduce((sum, i) => sum.plus(i.amount), new D(0));
  const discount = new D(fixedDiscount);
  if (discount.gt(subtotal)) fail(400, 'Discount exceeds the subtotal.');
  const taxable = subtotal.minus(discount);
  const taxAmount = round(taxable.times(taxRate).div(100));
  const total = taxable.plus(taxAmount);
  if (subtotal.gte('1e16') || total.gte('1e16')) fail(400, 'Invoice amount exceeds the supported range.');
  if (total.lte(0)) fail(400, 'Invoice total must be positive.');
  return {
    items: lines,
    subtotal: subtotal.toFixed(2),
    discount: discount.toFixed(2),
    tax_rate: new D(taxRate).toFixed(2),
    tax_amount: taxAmount.toFixed(2),
    total: total.toFixed(2),
  };
}
