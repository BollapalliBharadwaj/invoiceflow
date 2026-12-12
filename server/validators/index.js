import { z } from 'zod';
export const id = z.coerce.number().int().positive().max(4294967295);
const short = (max) => z.string().trim().max(max);
const name = short(160).min(1);
const email = z.string().trim().email().max(254).toLowerCase();
const optionalEmail = z.union([email, z.literal('')]);
export const currency = z.enum(['INR', 'USD', 'EUR', 'GBP', 'AUD', 'CAD', 'SGD', 'NZD', 'CHF']);
export const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((value) => {
    const d = new Date(value + 'T00:00:00Z');
    return value >= '1000-01-01' && Number.isFinite(+d) && d.toISOString().slice(0, 10) === value;
  }, 'Invalid calendar date');
function decimal(integerDigits, places) {
  const pattern = new RegExp('^(?:0|[1-9]\\d{0,' + (integerDigits - 1) + '})(?:\\.\\d{1,' + places + '})?$');
  return z
    .union([z.string(), z.number().finite()])
    .transform(String)
    .pipe(z.string().regex(pattern, 'Invalid decimal value or precision'));
}
export const money = decimal(16, 2);
const quantity = decimal(7, 3).refine((x) => Number(x) > 0, 'Quantity must be positive');
const tax = decimal(3, 2).refine((x) => Number(x) <= 100, 'Maximum tax rate is 100%');
export const item = z
  .object({ description: short(500).min(1), quantity, unit_price: decimal(12, 2) })
  .strict();
export const requestKey = z
  .string()
  .min(8)
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/);
export const clientInput = z
  .object({
    name,
    company_name: short(160).optional(),
    email: optionalEmail.optional(),
    phone: short(50).optional(),
    billing_address: short(800).optional(),
    tax_number: short(60).optional(),
  })
  .strict();
export const clientPatch = clientInput.partial();
const financial = {
  items: z.array(item).min(1).max(100),
  currency,
  issue_date: date,
  due_date: date,
  tax_rate: tax,
  discount: money,
  notes: short(4000),
};
const newInvoiceFields = {
  ...financial,
  tax_rate: tax.default('0'),
  discount: money.default('0'),
  notes: financial.notes.default(''),
};
export const createInput = z
  .object({ ...newInvoiceFields, client_id: id, request_key: requestKey.optional() })
  .strict();
export const mcpCreate = z
  .object({
    ...newInvoiceFields,
    client_name: name,
    client_email: optionalEmail.optional(),
    company_name: short(160).optional(),
    request_key: requestKey.optional(),
  })
  .strict();
export const editInput = z
  .object({ ...financial, client_id: id })
  .partial()
  .extend({ version: id.optional() })
  .strict();
export const paymentInput = z
  .object({
    amount: money.refine((x) => Number(x) > 0, 'Enter a positive amount'),
    payment_method: short(60).min(1),
    payment_date: date,
    reference_number: short(120).default(''),
    notes: short(1000).default(''),
    request_key: requestKey,
  })
  .strict();
export const pagination = { page: id.default(1), limit: z.coerce.number().int().min(1).max(100).default(20) };
export const clientQuery = z.object({ q: short(160).default(''), ...pagination }).strict();
export const invoiceQuery = z
  .object({
    q: short(160).default(''),
    client: short(160).optional(),
    client_id: id.optional(),
    status: z.enum(['draft', 'sent', 'paid', 'cancelled', 'overdue']).optional(),
    from: date.optional(),
    to: date.optional(),
    currency: currency.optional(),
    ...pagination,
  })
  .strict();
export const profileInput = z
  .object({
    business_name: short(160),
    business_email: optionalEmail,
    business_address: short(800),
    business_phone: short(50),
    tax_number: short(60),
    currency,
  })
  .partial()
  .strict();
const password = z
  .string()
  .min(10)
  .max(72)
  .refine((x) => Buffer.byteLength(x) <= 72, 'Password exceeds 72 bytes');
export const registerInput = z.object({ name: short(120).min(1), email, password }).strict();
export const loginInput = z.object({ email, password: z.string().min(1).max(128) }).strict();
