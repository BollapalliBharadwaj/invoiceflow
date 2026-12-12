# InvoiceFlow

**From conversation to invoice in seconds.**

InvoiceFlow is a working invoicing MVP for the Volopay Product & Tech Assignment. A freelancer, consultant, agency, or small business can ask Claude to create a draft, open it in InvoiceFlow, edit line items, publish a read-only invoice, export a PDF, and record payments. Claude supplies the language understanding. The application runs deterministic business logic and requires no model API credentials.

## Architecture

```mermaid
flowchart LR
  U[Business owner] --> C[Claude custom connector]
  C -->|HTTPS /mcp with workspace key| M[Official MCP SDK]
  U --> V[React app on Vercel]
  V -->|JWT /api| R[Express REST routes]
  M --> S[Shared invoice and payment services on Render]
  R --> S
  S -->|mysql2 pool and transactions| D[(MySQL 8)]
  P[Invoice recipient] -->|Read-only token link| V
```

The client uses React, Vite, Tailwind CSS, React Router, Axios, Lucide, Recharts, React Hot Toast and lazy-loaded jsPDF with AutoTable. The Node.js ES module server uses Express, mysql2/promise, decimal.js, Zod, bcrypt, JWT, Helmet, express-rate-limit and the official TypeScript MCP SDK. Both projects have independent npm lockfiles.

```text
client/
  public/           Brand mark and local PDF font with its license
  src/
    components/     Forms, invoice preview, actions, table and modal
    context/        Persistent authenticated session
    hooks/          Data requests, cancellation and debounced search
    layouts/        Responsive protected workspace
    pages/          Landing, auth, dashboard, invoices, clients, settings, integrations
    services/       HTTP client and session error handling
    utils/          Decimal formatting, live calculation preview and PDF export
  vercel.json       SPA routing and response headers
server/
  config/           Environment validation and pooled MySQL connections
  controllers/      REST invoice actions
  routes/           Account, client, invoice, integration and reporting routes
  middleware/       Authentication and safe error handling
  repositories/     Account and invoice queries
  services/         Transactions, billing, payments and dashboard statistics
  validators/       Shared input schemas
  mcp/              Streamable HTTP endpoint and eight tools
  database/         schema.sql, versioned migrations and migration runner
  tests/            Money, MySQL, REST, MCP and browser tests
  app.js            Express application factory
  server.js         HTTP listener
render.yaml         Render Blueprint for the API and MCP endpoint
DEPLOYMENT.md       Hosting guide, verification and provider costs
```

## Run locally

Use Node.js **22.12 or later in the 22.x LTS line**, npm and MySQL 8 with InnoDB. The instructions below use PowerShell. On macOS or Linux, replace `Copy-Item` with `cp` and use the corresponding shell environment syntax. Run the server commands from `server/` so dotenv finds the correct file.

### 1. Create the database

Open the MySQL client with an account authorized to create a database and user. Run the following once on a local MySQL 8.0.18+ installation. Use fresh names on a shared installation. The user creation statement displays a generated password. Save it in the local server environment.

```sh
mysql -u root -p
```

```sql
CREATE DATABASE invoiceflow CHARACTER SET utf8mb4;
CREATE USER 'invoiceflow_user'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
ON invoiceflow.* TO 'invoiceflow_user'@'localhost';
```

### 2. Start the backend

```powershell
cd server
npm ci
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Put the generated signing secret in `JWT_SECRET`, enter the database password in `DB_PASSWORD`, and confirm `DB_HOST`, `DB_PORT`, `DB_USER` and `DB_NAME`. Quote dotenv values that contain spaces or a hash. Then run:

```sh
npm run migrate
npm run dev
```

The database-backed readiness endpoint is [localhost:5000/health](http://localhost:5000/health). The migration runner uses a database-specific advisory lock and records each successful migration with its checksum. The first migration is safe to rerun after an interrupted table creation. Use a new numbered migration for later schema changes. `database/schema.sql` is the initial schema reference. Use the migration runner to install it.

### 3. Start the frontend in another terminal

```powershell
cd client
npm ci
Copy-Item .env.example .env
npm run dev
```

Open [localhost:5173](http://localhost:5173), create an account, and enter its billing identity in **Settings**. A new account starts with an empty ledger. Use **Clients → Add client** and **Invoices → New invoice** for manual creation, or connect Claude after deployment. The invoice menu provides viewing, editing, publishing, payment, sharing and download actions appropriate to the invoice's status.

For a production-mode frontend check, stop the Vite dev server, run `npm run build`, then `npm run preview -- --port 5173 --strictPort` in `client/`. Run `npm start` in `server/` to serve the API without file watching.

## Configuration

| Server variable | Purpose |
| --- | --- |
| `PORT`, `NODE_ENV` | HTTP port, default 5000, and runtime environment |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | MySQL service address, database and application identity |
| `DB_SSL`, `DB_SSL_CA` | Use verified TLS in production. Supply the provider's CA as PEM with real newlines or escaped newlines when it has a private issuer. Use its certificate-matching DNS hostname. |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Random signing secret of at least 32 bytes and dashboard session lifetime, default 7d |
| `CLIENT_URL` | Exact frontend origin used for browser CORS and links returned by tools |
| `PUBLIC_SERVER_URL` | Canonical API origin. Both public origins require HTTPS in production. |
| `TRUST_PROXY_HOPS` | Trusted forwarding hops for client-IP rate limiting, default 0 locally and 1 in the Render Blueprint |
| `TEST_DB_NAME` | Opt-in isolated integration database whose name ends in `_test` |
| `BROWSER_PATH` | Installed Chrome or Edge executable used by the optional browser test |

| Vite variable | Local default |
| --- | --- |
| `VITE_API_URL` | `http://localhost:5000/api` |
| `VITE_MCP_URL` | `http://localhost:5000/mcp` |

Vite embeds its variables during the build. Keep credentials on the server. Each account generates its connector key in **Integrations**. The server persists only its SHA-256 digest. There is no shared connector secret in the environment templates.

## Data model and financial rules

| Table | Role and relationships |
| --- | --- |
| `users` | Login hash, business details, default currency, next invoice number, connector key digest and last authenticated usage |
| `clients` | Account-owned billing contacts. Email is unique per account when present. Clients with invoice history are retained. |
| `invoices` | Account and client, immutable billing snapshots, invoice number unique per user, dates, totals, status, origin, version and sharing token |
| `invoice_items` | Ordered invoice lines with description, decimal quantity, unit price and rounded amount |
| `payments` | Invoice, amount, method, date, reference, private notes and unique retry key |
| `schema_migrations` | Applied migration filenames, checksums and timestamps |

A composite foreign key ties each invoice to a client in the same workspace. Account, client, status, due-date and issue-date indexes support the common queries. Creating an invoice locks the owner's sequence row. Client resolution, numbering, line insertion and totals commit together. An optional `request_key` makes repeated invoice creation safe. The same key with different contents returns a conflict.

- The server rounds each quantity × price to two decimals, half up. It sums the lines, subtracts the fixed discount, then calculates and rounds the percentage tax. Total equals discounted subtotal plus tax. Monetary values stay decimal strings in storage, calculations and JSON responses. Chart coordinates use numbers for plotting only.
- Quantities support three decimal places. Prices, discounts and amounts support two. Supported currencies are INR, USD, EUR, GBP, AUD, CAD, SGD, NZD and CHF. The invoice total must be positive.
- Drafts can be edited, deleted, cancelled or published. A version check protects browser edits from overwriting a changed draft. Publishing creates a random 256-bit token and changes the status to `sent`. A published invoice is read-only.
- Payments lock the invoice and require a retry key. Partial payments reduce the balance. Paying the remaining amount changes the status to `paid`. An invoice with payments cannot be cancelled. Cancelling an unpaid invoice revokes its public link.
- Overdue is derived when a sent invoice has a positive balance past its due date in UTC. The dashboard's invoiced amount covers published and paid invoices. Outstanding and overdue exclude drafts and cancellations. Revenue is recognized by recorded payment date. Counts include drafts, and all financial aggregates are grouped by currency.
- The client and business details are captured when the draft is created. Changing the client selected on a draft captures that client's current details. Later address-book or profile edits preserve the existing invoice snapshots.

## REST API

Paths below are relative to `/api`. Except for registration, login and public invoice reading, send `Authorization: Bearer <dashboard JWT>`. JSON validation and business errors return `{"error":"message"}` with an appropriate HTTP status. Successful list responses contain `rows`, `total`, `page` and `limit`.

| Method and path | Input or result |
| --- | --- |
| POST `/auth/register` | `name, email, password`. Returns a user and JWT. Passwords require at least 10 characters and at most 72 UTF-8 bytes. |
| POST `/auth/login` | `email, password`. Returns a user and JWT. |
| GET / PATCH `/me` | Read or update business name, email, address, phone, tax number and currency. |
| GET / POST `/clients` | Search with `q, page, limit`, or create with `name` and optional company, email, phone, billing address and tax number. |
| GET / PATCH / DELETE `/clients/:id` | Read, update or safely delete a contact. |
| GET `/invoices?client_id=…` | Invoice history for a client in this workspace. |
| GET `/invoices` | Search with `q` or `client`. Filter by `client_id, status, currency, from, to`. Dates filter issue dates inclusively. Page sizes are 1–100. |
| POST `/invoices` | `client_id, items, currency, issue_date, due_date`, optional `tax_rate, discount, notes, request_key`. Creates a draft. |
| GET / PATCH / DELETE `/invoices/:id` | Read details and payments, update draft fields, or delete a draft. Pass the current `version` for optimistic concurrency. An `items` array replaces all lines. |
| POST `/invoices/:id/publish` or `/cancel` | Publish or cancel according to the lifecycle above. |
| POST `/invoices/:id/payments` | `amount, payment_method, payment_date, request_key`, optional `reference_number, notes`. Returns the updated ledger. |
| POST `/invoices/:id/paid` | Same payment metadata with the amount omitted. Records the locked outstanding balance. |
| GET `/dashboard` | Totals by currency, status counts, six months of receipts, recent invoices, invoice and client counts. |
| GET `/integration` | Key presence and last authenticated MCP request time. |
| POST / DELETE `/integration/key` | Generate or replace the workspace key, or revoke it. Creation returns the secret once. |
| GET `/public/:token` | Public projection for a published or paid invoice. Internal payment references, notes, account IDs and connector credentials are excluded. |

Each line item contains `description, quantity, unit_price`. Dates use ISO `YYYY-MM-DD`. Prefer decimal strings for exactness. Use a UUID as a retry key. The browser public URL is `/p/:token`. The PDF is generated locally from the same invoice data returned by the API.

## Remote MCP and Claude

The official SDK's stateless Streamable HTTP transport handles `POST /mcp`. Each request authenticates a revocable workspace bearer key before the server registers its tools. The SDK negotiates initialization and protocol versions and returns MCP content plus structured tool results. Tools call the same service functions used by REST. Standalone GET streaming is optional in this transport and returns 405. The installed SDK reference for this implementation was v1.32.2. [Official TypeScript SDK v1](https://github.com/modelcontextprotocol/typescript-sdk/tree/v1.x) · [Streamable HTTP specification](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)

| Tool | Inputs and behavior |
| --- | --- |
| `create_invoice` | Client name, optional client email/company, items, currency, issue and due dates, optional tax, discount, notes and retry key. Resolves by supplied email or exact name. Ambiguous names require an email. Returns ID, number, client name, total, currency, draft status and dashboard URL. |
| `list_invoices` | Same pagination and filters as the REST list. |
| `get_invoice` | `id`. Includes billing snapshots, line items, totals and payments. |
| `update_invoice` | `id, changes`. Send changed draft fields and preferably its current version. |
| `create_client` | `name` and optional contact or billing fields. |
| `list_clients` | Optional `q, page, limit`. |
| `get_invoice_summary` | Empty object. Returns the workspace dashboard data. |
| `mark_invoice_paid` | `id, confirmed: true, payment_method, payment_date, request_key`, optional reference and notes. The tool instructs Claude to show the invoice and amount and obtain confirmation before recording the balance. |

### Connect a hosted instance

1. Deploy using [the hosting guide](DEPLOYMENT.md). Claude's remote connector reaches the server from Anthropic's infrastructure on public HTTPS port 443.
2. Sign in to InvoiceFlow. Open **Integrations**, generate a workspace key, and copy the endpoint and key.
3. In Claude, open **Customize → Connectors → Add custom connector**. For a managed organization, an authorized administrator adds the custom web connector in organization settings.
4. Enter the Render URL ending in `/mcp`. Select **API key**, choose **Authorization: Bearer**, and enter the generated key without the word Bearer.
5. Enable InvoiceFlow in a Claude conversation and request a draft. Check the returned invoice number and dashboard link. An issuance time or an authenticated request only demonstrates activity with the key. Verify a Claude connection by performing a tool call from Claude itself. [Claude connector setup and supported sign-in methods](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)

**Example prompts**

> Create a draft invoice for ABC Technologies in INR, issued today and due in 15 days. Bill ₹25,000 for website development and ₹5,000 for maintenance, one of each. Apply 18% tax and return the invoice link.

> Find overdue INR invoices for ABC Technologies. Show their balances.

> Update the maintenance line on my draft to ₹6,000, keeping the other line and tax rate. Show the new total.

## Demo walkthrough

1. Log in, fill in the business profile, connect the deployed endpoint in Claude, and submit the first prompt above.
2. The draft should total **₹35,400.00**. Open its dashboard URL and verify the source indicator. To inspect the storage directly, run the following parameterized lookup from a trusted MySQL session, using the test account's email and the number returned by Claude.

```sql
SET @owner_email = 'your-demo-account@example.com';
SET @invoice_number = 'INV-00001';
SELECT i.invoice_number, i.source, i.status, i.total, it.description, it.amount
FROM invoices i
JOIN users u ON u.id = i.user_id
JOIN invoice_items it ON it.invoice_id = i.id
WHERE u.email = @owner_email AND i.invoice_number = @invoice_number
ORDER BY it.id;
```

3. Choose **Edit draft**, change maintenance to ₹6,000, save and reload. The total is **₹36,580.00**.
4. Publish, download the PDF and open the public link in a signed-out browser.
5. Record a ₹10,000 transfer. The balance becomes **₹26,580.00**. Record the remaining balance. The invoice becomes paid.
6. In an otherwise empty workspace, the INR dashboard now shows **₹36,580.00** invoiced and received, with **₹0.00** outstanding.

## Tests and verification

The integration suite uses an actual MySQL database, a real loopback HTTP listener and the official MCP client. To enable it, create a separate test database with the same schema privileges as the local application user:

```sql
CREATE DATABASE invoiceflow_test CHARACTER SET utf8mb4;
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
ON invoiceflow_test.* TO 'invoiceflow_user'@'localhost';
```

```powershell
cd server
$env:TEST_DB_NAME = 'invoiceflow_test'
npm test
```

The tests apply migrations, create uniquely named accounts and clean up only their own fixtures. Omitting `TEST_DB_NAME` runs the calculation tests and explicitly skips the database suite.

To reproduce the browser check, start the frontend and API locally against an isolated demo database. It creates a unique demo account, retains its invoice for inspection, and revokes the connector key. From `server/` run:

```powershell
$env:BROWSER_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm run test:browser
```

The runner accepts `TEST_WEB_URL` and `TEST_API_ORIGIN` for alternate local ports, and `TEST_ARTIFACTS` for optional screenshots and a downloaded PDF. The client build must point at the matching API origin.

The local Node test runner reported **13 passed, 0 failed and 0 skipped** with MySQL 8.0.40. A separate Chrome test ran against the Vite production build. The downloaded PDF rendered on one page with the rupee glyph, ₹31,000 subtotal, ₹5,580 tax and ₹36,580 total.

| Verification | Local result |
| --- | --- |
| Money, tax, discounts, rounding and validation | Passed |
| MySQL migrations, creation, forced rollback and concurrent numbering | Passed |
| JWT login, workspace isolation, immutable snapshots and key revocation | Passed |
| MCP initialization, tool discovery and execution of all eight tools | Passed |
| Partial/full payments, retry handling, overpayment rejection and per-currency reporting | Passed |
| Browser login → MCP draft → edit → publish → signed-out public view → PDF → payment → dashboard | Passed using local Chrome and the production frontend build |
| Hosted Vercel, Render and cloud MySQL | Prepared for owner deployment |
| Live Claude conversation against the deployed endpoint | Requires the signed-in external demo above |

## Deployment, security and MVP limits

Use [DEPLOYMENT.md](DEPLOYMENT.md) for the Render Blueprint, Vercel root and build settings, persistent Railway or Aiven MySQL, migration order, verified TLS, environment variables, cloud checks and dated provider pricing. The Blueprint selects paid Render Starter compute so it can run migrations in a pre-deploy step.

- Passwords use bcrypt. Dashboard tokens have an issuer, audience and expiry. Logout removes the browser session. Rotating the JWT signing secret invalidates existing sessions. MCP keys are separate from dashboard JWTs, can be rotated independently, and grant access to one workspace.
- One user owns one workspace in this MVP. A Claude organization connector configured with a shared key gives its members the same workspace access. Use a dedicated demo account for a shared assignment connector.
- Dashboard JWTs use browser local storage. The app uses React text rendering, restricted cross-origin requests, safe error responses and input validation. Do not add untrusted scripts to the frontend. The in-process IP limiters suit a single API instance. A horizontal deployment needs a shared rate-limit store.
- Public invoice URLs are bearer links. Share them with the intended recipient. Drafts never receive a token, and cancellation revokes an unpaid published link. Anyone with a valid link can read the information on the invoice.
- Nine two-decimal currencies are supported. Tax is a single percentage applied after a fixed discount. UTC determines overdue and reporting dates. PDF text coverage follows the bundled Noto Sans font.
- Payment recording is manual. Email delivery, bank collection, subscription enforcement, multi-user roles and password recovery are outside the assignment MVP.
- Proposed launch pricing is Free for 5 invoices per month, Pro at ₹299/month and Business at ₹799/month. These are business-pitch tiers. The MVP grants access to the implemented invoicing tools at registration.
