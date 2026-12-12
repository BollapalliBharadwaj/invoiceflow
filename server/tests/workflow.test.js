import 'dotenv/config';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

test(
  'MySQL, REST and Streamable HTTP integration',
  { skip: !process.env.TEST_DB_NAME && 'Set TEST_DB_NAME to a dedicated database ending in _test' },
  async (t) => {
    const target = process.env.TEST_DB_NAME;
    assert.match(target, /^[a-zA-Z0-9_]+_test$/);
    process.env.DB_NAME = target;
    execFileSync(process.execPath, ['database/migrate.js'], { stdio: 'inherit' });
    const { db, rows } = await import('../config/db.js');
    const { createApp } = await import('../app.js');
    const listener = createApp().listen(0, '127.0.0.1');
    await new Promise((resolve) => listener.once('listening', resolve));
    const origin = 'http://127.0.0.1:' + listener.address().port;
    const run = randomUUID(),
      password = 'Test-' + randomUUID(),
      email = run + '@example.test';
    let token, other, key, invoice, client, link, sdk;
    const today = new Date().toISOString().slice(0, 10);
    const due = new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10);
    const draft = {
      client_name: 'ABC Technologies',
      client_email: 'billing@example.test',
      currency: 'INR',
      issue_date: today,
      due_date: due,
      tax_rate: '18',
      items: [
        { description: 'Website development', quantity: 1, unit_price: 25000 },
        { description: 'Maintenance', quantity: 1, unit_price: 5000 },
      ],
      request_key: run,
    };
    const call = async (path, method = 'GET', body, auth = token) => {
      const response = await fetch(origin + '/api' + path, {
        method,
        headers: { 'content-type': 'application/json', ...(auth && { authorization: 'Bearer ' + auth }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: response.status, data: response.status === 204 ? null : await response.json() };
    };
    const tool = async (name, args = {}) => {
      const result = await sdk.callTool({ name, arguments: args });
      assert.ok(!result.isError, JSON.stringify(result.content));
      return result.structuredContent;
    };
    const owners = [];
    try {
      await t.test(
        'Register, authenticate, reject invalid credentials and enforce private routes',
        async () => {
          assert.equal((await call('/me')).status, 401);
          for (const [index, mail] of [email, 'other-' + email].entries()) {
            const signup = await call('/auth/register', 'POST', {
              name: 'Test studio',
              email: mail,
              password,
            });
            assert.equal(signup.status, 201, JSON.stringify(signup.data));
            owners.push(signup.data.user.id);
            if (index) other = signup.data.token;
          }
          assert.equal((await call('/auth/login', 'POST', { email, password: 'wrong' })).status, 401);
          const login = await call('/auth/login', 'POST', { email, password });
          assert.equal(login.status, 200);
          token = login.data.token;
          assert.equal((await call('/me')).data.email, email);
        },
      );
      await t.test(
        'Authenticate MCP, initialize with the official client and discover eight tools',
        async () => {
          assert.equal((await fetch(origin + '/mcp', { method: 'POST' })).status, 401);
          key = (await call('/integration/key', 'POST', {})).data.key;
          sdk = new Client({ name: 'integration-tests', version: '1.0.0' });
          await sdk.connect(
            new StreamableHTTPClientTransport(new URL('/mcp', origin), {
              requestInit: { headers: { Authorization: 'Bearer ' + key } },
            }),
          );
          assert.deepEqual((await sdk.listTools()).tools.map((x) => x.name).sort(), [
            'create_client',
            'create_invoice',
            'get_invoice',
            'get_invoice_summary',
            'list_clients',
            'list_invoices',
            'mark_invoice_paid',
            'update_invoice',
          ]);
        },
      );
      await t.test('Create via MCP, verify physical MySQL records and retry safely', async () => {
        invoice = await tool('create_invoice', draft);
        assert.equal(invoice.total, '35400.00');
        assert.equal(invoice.status, 'draft');
        assert.equal((await tool('create_invoice', draft)).id, invoice.id);
        const [record] = await rows('SELECT source,client_id FROM invoices WHERE id=?', [invoice.id]);
        assert.equal(record.source, 'mcp');
        client = record.client_id;
        assert.equal((await rows('SELECT id FROM invoice_items WHERE invoice_id=?', [invoice.id])).length, 2);
        assert.equal((await tool('list_invoices', { client: 'ABC', from: today, to: today })).total, 1);
        assert.equal((await tool('get_invoice', { id: invoice.id })).public_token, null);
      });
      await t.test('Reject cross-workspace read, edit, publish, client selection and payment', async () => {
        for (const [path, method, body] of [
          ['/invoices/' + invoice.id, 'GET'],
          ['/invoices/' + invoice.id, 'PATCH', { notes: 'Change' }],
          ['/invoices/' + invoice.id + '/publish', 'POST', {}],
          ['/clients/' + client, 'GET'],
          [
            '/invoices/' + invoice.id + '/paid',
            'POST',
            { request_key: run, payment_method: 'Cash', payment_date: today },
          ],
        ])
          assert.equal((await call(path, method, body, other)).status, 404);
        const cross = await call(
          '/invoices',
          'POST',
          { client_id: client, items: draft.items, issue_date: today, due_date: due, currency: 'USD' },
          other,
        );
        assert.equal(cross.status, 404);
        assert.equal((await call('/invoices', 'GET', undefined, other)).data.total, 0);
      });
      await t.test(
        'Roll back client, invoice, sequence and line items together on an insert failure',
        async () => {
          const { createInvoice } = await import('../services/invoices.js');
          const [before] = await rows('SELECT next_invoice FROM users WHERE id=?', [owners[0]]);
          await assert.rejects(
            createInvoice(
              owners[0],
              {
                ...draft,
                client_name: 'Rollback',
                client_email: 'rollback@example.test',
                request_key: randomUUID(),
                notes: '',
                items: [...draft.items, { description: 'x'.repeat(501), quantity: '1', unit_price: '1' }],
              },
              'mcp',
            ),
          );
          assert.deepEqual((await rows('SELECT next_invoice FROM users WHERE id=?', [owners[0]]))[0], before);
          assert.equal(
            (await rows('SELECT id FROM clients WHERE user_id=? AND name=?', [owners[0], 'Rollback'])).length,
            0,
          );
        },
      );
      await t.test('Concurrent creates allocate distinct invoice numbers', async () => {
        const made = await Promise.all(
          Array.from({ length: 4 }, () =>
            tool('create_invoice', { ...draft, currency: 'USD', request_key: randomUUID() }),
          ),
        );
        assert.equal(new Set(made.map((i) => i.invoice_number)).size, 4);
      });
      await t.test(
        'Edit a Claude-created draft in REST, retain snapshots and publish a private-to-public invoice',
        async () => {
          await tool('create_client', { name: 'Another client' });
          assert.equal((await tool('list_clients', { q: 'Another' })).total, 1);
          await call('/clients/' + client, 'PATCH', { name: 'Renamed' });
          assert.equal((await call('/clients/' + client)).data.email, 'billing@example.test');
          await call('/me', 'PATCH', { business_name: 'Changed business' });
          await tool('update_invoice', { id: invoice.id, changes: { notes: 'Thank you' } });
          const record = (await call('/invoices/' + invoice.id)).data;
          assert.equal(record.total, '35400.00');
          assert.equal(record.client_snapshot.name, 'ABC Technologies');
          assert.equal(record.business_snapshot.name, 'Test studio');
          const update = {
            version: record.version,
            items: [
              ...draft.items.slice(0, 1),
              { description: 'Maintenance', quantity: 1, unit_price: 6000 },
            ],
          };
          const result = await call('/invoices/' + invoice.id, 'PATCH', update);
          assert.equal(result.data.total, '36580.00');
          assert.equal((await call('/invoices/' + invoice.id, 'PATCH', update)).status, 409);
          const pub = await call('/invoices/' + invoice.id + '/publish', 'POST', {});
          link = pub.data.public_token;
          assert.match(link, /^[a-f0-9]{64}$/);
          const view = (await call('/public/' + link, 'GET', undefined, null)).data;
          assert.equal(view.total, '36580.00');
          assert.ok(!('payments' in view));
          assert.equal((await call('/clients/' + client, 'DELETE')).status, 409);
        },
      );
      await t.test(
        'Record partial payment, prevent overpayment, handle duplicate payment and settle through MCP',
        async () => {
          const path = '/invoices/' + invoice.id + '/payments';
          const pay = {
            amount: '10000.00',
            payment_method: 'Bank transfer',
            payment_date: today,
            request_key: randomUUID(),
          };
          const concurrent = await Promise.all([call(path, 'POST', pay), call(path, 'POST', pay)]);
          for (const entry of concurrent) assert.equal(entry.data.balance, '26580.00');
          assert.equal(
            (await call(path, 'POST', { ...pay, amount: '26580.01', request_key: randomUUID() })).status,
            400,
          );
          assert.equal((await call('/invoices/' + invoice.id + '/cancel', 'POST', {})).status, 409);
          const args = {
            id: invoice.id,
            payment_method: 'Transfer',
            payment_date: today,
            request_key: randomUUID(),
          };
          assert.ok((await sdk.callTool({ name: 'mark_invoice_paid', arguments: args })).isError);
          assert.equal((await tool('mark_invoice_paid', { ...args, confirmed: true })).status, 'paid');
          const final = (await call('/invoices/' + invoice.id)).data;
          assert.equal(final.balance, '0.00');
          assert.equal(final.payments.length, 2);
          const stats = await tool('get_invoice_summary');
          assert.equal(stats.totals.find((t) => t.currency === 'INR').received, '36580.00');
          assert.equal(stats.totals.find((t) => t.currency === 'USD').received, '0.00');
          assert.equal(stats.revenue[0].amount, '36580.00');
        },
      );
      await t.test('Derive overdue, cancel an unpaid invoice, invalidate sharing, revoke key', async () => {
        const overdue = await tool('create_invoice', {
          ...draft,
          issue_date: '2020-01-01',
          due_date: '2020-01-10',
          request_key: randomUUID(),
        });
        const pub = (await call('/invoices/' + overdue.id + '/publish', 'POST', {})).data;
        assert.equal(pub.display_status, 'overdue');
        assert.equal((await tool('list_invoices', { status: 'overdue' })).total, 1);
        assert.equal(
          (await call('/invoices/' + overdue.id + '/cancel', 'POST', {})).data.status,
          'cancelled',
        );
        assert.equal((await call('/public/' + pub.public_token)).status, 404);
        await call('/integration/key', 'DELETE');
        assert.equal(
          (await fetch(origin + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + key } }))
            .status,
          401,
        );
      });
    } finally {
      await sdk?.close();
      await new Promise((resolve) => listener.close(resolve));
      for (const owner of owners) {
        await rows('DELETE p FROM payments p JOIN invoices i ON i.id=p.invoice_id WHERE i.user_id=?', [
          owner,
        ]);
        await rows('DELETE FROM invoices WHERE user_id=?', [owner]);
        await rows('DELETE FROM clients WHERE user_id=?', [owner]);
        await rows('DELETE FROM users WHERE id=?', [owner]);
      }
      await db.end();
    }
  },
);
