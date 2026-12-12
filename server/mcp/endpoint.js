import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import {
  mcpCreate,
  editInput,
  id,
  clientInput,
  clientQuery,
  invoiceQuery,
  paymentInput,
} from '../validators/index.js';
import {
  createInvoice,
  getInvoice,
  editInvoice,
  overview,
  listInvoices,
  recordPayment,
} from '../services/invoices.js';
import { addClient, listClients } from '../services/clients.js';
import { summary } from '../services/dashboard.js';
import { connectorOwner } from '../services/accounts.js';
import { safeError } from '../middleware/errors.js';
import { bearer } from '../middleware/auth.js';
export function createServer(owner) {
  const server = new McpServer({ name: 'InvoiceFlow', version: '1.0.0' });
  function tool(name, description, schema, readOnlyHint, run) {
    server.registerTool(
      name,
      { description, inputSchema: schema, annotations: { readOnlyHint, openWorldHint: false } },
      async (args) => {
        try {
          const data = await run(args);
          return { structuredContent: data, content: [{ type: 'text', text: JSON.stringify(data) }] };
        } catch (err) {
          const error = safeError(err);
          return { isError: true, content: [{ type: 'text', text: error.message }] };
        }
      },
    );
  }
  tool(
    'create_invoice',
    'Create a persistent draft. Use YYYY-MM-DD dates, decimal amounts and a fixed pre-tax discount. Reuse request_key for retries. Resolves a workspace client by email or exact name.',
    mcpCreate,
    false,
    async (data) => overview(await createInvoice(owner, data, 'mcp')),
  );
  tool(
    'list_invoices',
    'Search this workspace by client, issue date range, currency or status. Results are paginated.',
    invoiceQuery,
    true,
    (args) => listInvoices(owner, args),
  );
  tool(
    'get_invoice',
    'Read a workspace invoice, billing snapshots, line items, totals and payment history.',
    z.object({ id }),
    true,
    (args) => getInvoice(owner, args.id),
  );
  tool(
    'update_invoice',
    'Edit a draft. Send only changed fields. An items array replaces all lines. Send the current version to detect concurrent edits.',
    z.object({ id, changes: editInput }),
    false,
    async (args) => overview(await editInvoice(owner, args.id, args.changes)),
  );
  tool('create_client', 'Save a billing contact to this workspace.', clientInput, false, (args) =>
    addClient(owner, args),
  );
  tool(
    'list_clients',
    'Find workspace billing contacts by name, company or email, with pagination.',
    clientQuery,
    true,
    (args) => listClients(owner, args),
  );
  tool(
    'get_invoice_summary',
    'Get workspace invoice and payment totals by currency, six months of receipts, statuses and recent invoices.',
    z.object({}),
    true,
    () => summary(owner),
  );
  tool(
    'mark_invoice_paid',
    'Record the full outstanding balance of a published invoice as a manual payment. First show the user the invoice number, amount and currency and obtain explicit confirmation. Use a unique request_key and reuse it for retries.',
    paymentInput.omit({ amount: true }).extend({ id, confirmed: z.literal(true) }),
    false,
    async ({ id, ...data }) => overview(await recordPayment(owner, id, data, true)),
  );
  return server;
}
export async function mcpEndpoint(req, res) {
  let owner;
  try {
    owner = await connectorOwner(bearer(req));
  } catch (err) {
    const error = safeError(err);
    if (error.status === 401) res.set('WWW-Authenticate', 'Bearer realm="InvoiceFlow"');
    return res
      .status(error.status)
      .json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: error.message } });
  }
  if (req.method !== 'POST') return res.set('Allow', 'POST').status(405).end();
  const server = createServer(owner);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  res.once('close', () => {
    server.close().catch(() => {});
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
}
