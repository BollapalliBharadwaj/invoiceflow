import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const web = new URL(process.env.TEST_WEB_URL || 'http://localhost:5173');
const backend = new URL(process.env.TEST_API_ORIGIN || 'http://localhost:5000');
for (const url of [web, backend])
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), 'Use a local test deployment.');
if (!process.env.BROWSER_PATH)
  throw new Error('Set BROWSER_PATH to the installed Chrome or Edge executable.');
const artifacts = process.env.TEST_ARTIFACTS;
if (artifacts) await mkdir(artifacts, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, acceptDownloads: true });
const page = await ctx.newPage(),
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const shot = async (name) => {
  if (artifacts) await page.screenshot({ path: join(artifacts, name + '.png') });
};
const sdk = new Client({ name: 'InvoiceFlow browser verification', version: '1.0.0' });
const run = randomUUID(),
  email = 'browser-' + run + '@example.test',
  password = 'Test-' + randomUUID();
try {
  await page.goto(web.href);
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await shot('landing');
  await page.getByRole('link', { name: 'Create your workspace' }).click();
  await page.getByLabel('Your name').fill('Northline Studio');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL('**/dashboard');
  await page.getByRole('button', { name: 'Log out' }).click();
  await page.waitForURL('**/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await page.waitForURL('**/dashboard');
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByLabel('Business email').fill('billing@northline.example');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByText('Business settings saved').waitFor();
  await page.getByRole('link', { name: 'Invoices', exact: true }).click();
  await page.getByRole('link', { name: 'New invoice', exact: true }).click();
  await page.getByRole('button', { name: 'Add client', exact: true }).click();
  await page.getByLabel('Client name', { exact: true }).fill('Manual billing contact');
  await page.getByRole('button', { name: 'Save client' }).click();
  await page.getByText('Manual billing contact', { exact: true }).waitFor();
  await page.getByLabel('Description 1').fill('Consultation');
  await page.getByLabel('Unit price', { exact: true }).fill('250');
  await page.getByRole('button', { name: 'Add line item' }).click();
  await page.getByRole('button', { name: 'Remove item 2' }).click();
  await page.getByRole('button', { name: 'Save as draft' }).click();
  await page.waitForURL(/\/invoices\/\d+$/, { timeout: 6000 }).catch(async () => {
    const alerts = await page.getByRole('alert').allTextContents();
    const invalid = await page
      .locator('input:invalid')
      .evaluateAll((fields) =>
        fields.map((f) => [f.type, f.placeholder, f.closest('label')?.innerText, f.validationMessage]),
      );
    throw new Error('Manual draft was not saved: ' + JSON.stringify({ alerts, invalid, errors }));
  });
  await page.getByText('₹250.00', { exact: true }).first().waitFor();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete draft', exact: true }).click();
  await page.waitForURL('**/invoices');
  await page.getByRole('link', { name: 'Clients', exact: true }).click();
  await page.getByRole('link', { name: 'Manual billing contact' }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete client', exact: true }).click();
  await page.waitForURL('**/clients');
  await page.getByRole('link', { name: 'Integrations', exact: true }).click();
  await page.getByRole('button', { name: 'Generate key' }).click();
  const key = await page.getByLabel('Connector key · displayed once').inputValue();
  await sdk.connect(
    new StreamableHTTPClientTransport(new URL('/mcp', backend), {
      requestInit: { headers: { Authorization: 'Bearer ' + key } },
    }),
  );
  const result = await sdk.callTool({
    name: 'create_invoice',
    arguments: {
      client_name: 'ABC Technologies',
      currency: 'INR',
      issue_date: new Date().toISOString().slice(0, 10),
      due_date: new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10),
      tax_rate: '18',
      request_key: run,
      items: [
        { description: 'Website development', quantity: 1, unit_price: 25000 },
        { description: 'Maintenance', quantity: 1, unit_price: 5000 },
      ],
    },
  });
  assert.ok(!result.isError, JSON.stringify(result.content));
  assert.equal(result.structuredContent.total, '35400.00');
  const invoice = result.structuredContent.invoice_number;
  await page.getByRole('link', { name: 'Invoices', exact: true }).click();
  await page.getByRole('button', { name: 'Actions for ' + invoice, exact: true }).click();
  await page.getByRole('link', { name: 'Edit draft' }).click();
  await page.getByLabel('Unit price', { exact: true }).nth(1).fill('6000');
  await page.getByRole('button', { name: 'Save as draft' }).click();
  await page.getByRole('button', { name: 'Publish invoice' }).waitFor();
  await page.reload();
  await page.getByText('₹36,580.00', { exact: true }).first().waitFor();
  await page.getByRole('button', { name: 'Publish invoice' }).click();
  const publicLink = await page.getByLabel('Public invoice URL').inputValue();
  await shot('published');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const file = await download;
  assert.equal(file.suggestedFilename(), invoice + '.pdf');
  assert.equal((await readFile(await file.path())).subarray(0, 5).toString(), '%PDF-');
  if (artifacts) await file.saveAs(join(artifacts, 'invoice.pdf'));
  const guest = await browser.newContext(),
    guestPage = await guest.newPage();
  await guestPage.goto(publicLink);
  await guestPage.getByText(invoice, { exact: true }).waitFor();
  assert.equal(await guestPage.getByRole('button', { name: 'Record payment' }).count(), 0);
  await guest.close();
  await page.getByRole('button', { name: 'Record payment' }).click();
  await page.getByLabel('Amount (INR)').fill('10000');
  await page.getByRole('button', { name: 'Save payment' }).click();
  await page.getByText('₹26,580.00', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Record payment' }).click();
  await page.getByRole('button', { name: 'Save payment' }).click();
  await page.locator('.status.paid').waitFor();
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await page.locator('.metric.received strong').waitFor();
  assert.equal(await page.locator('.metric.received strong').innerText(), '₹36,580.00');
  assert.equal(await page.locator('.metric.outstanding strong').innerText(), '₹0.00');
  await shot('overview');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('link', { name: 'Clients', exact: true }).click();
  await page.getByRole('link', { name: 'ABC Technologies' }).waitFor();
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'Mobile page overflow',
  );
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('link', { name: 'Integrations', exact: true }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Revoke', exact: true }).click();
  await page.getByRole('button', { name: 'Generate key' }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    'Browser workflow passed: login, MCP draft, manual edit, persistence, publish, PDF, signed-out public view, partial/full payment, metrics, mobile navigation and key revocation.',
  );
} finally {
  await sdk.close();
  await browser.close();
}
