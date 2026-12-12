import Decimal from 'decimal.js';
Decimal.set({ precision: 42, rounding: Decimal.ROUND_HALF_UP });
export const currencies = ['INR', 'USD', 'EUR', 'GBP', 'AUD', 'CAD', 'SGD', 'NZD', 'CHF'];
export const today = () => new Date().toISOString().slice(0, 10);
export const dateAfter = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
export const day = (value) =>
  value
    ? new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(value.slice(0, 10) + 'T00:00:00Z'))
    : '—';
export function money(value, currency = 'INR') {
  // Format the integer portion as a BigInt so large ledger values keep every cent.
  const [integer, cents] = new Decimal(value || 0).toFixed(2).split('.');
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .formatToParts(BigInt(integer))
    .map((p) => (p.type === 'fraction' ? cents : p.value))
    .join('');
}
export function preview(items, rate, discount) {
  try {
    const subtotal = items.reduce(
      (s, i) => s.plus(new Decimal(i.quantity || 0).times(i.unit_price || 0).toDecimalPlaces(2)),
      new Decimal(0),
    );
    const taxable = subtotal.minus(discount || 0);
    const tax = taxable
      .times(rate || 0)
      .div(100)
      .toDecimalPlaces(2);
    return { subtotal: subtotal.toFixed(2), tax: tax.toFixed(2), total: taxable.plus(tax).toFixed(2) };
  } catch {
    return { subtotal: '0', tax: '0', total: '0' };
  }
}
