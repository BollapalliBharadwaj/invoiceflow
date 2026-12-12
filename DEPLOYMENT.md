# Deploy InvoiceFlow

Deploy the repository as two services. Vercel serves the React app. One Render web service handles both the REST API and the Streamable HTTP MCP endpoint. The database lives on persistent MySQL 8 storage. The hostnames below are examples. Substitute the hostnames assigned to your deployments throughout.

## 1. Create a dedicated MySQL database

**Aiven.** Create an Aiven for MySQL service and select an available MySQL 8 release, such as 8.4. In the service's Connect section, create the `invoiceflow` database and an application user. Grant that user access to the application database. Copy the public hostname, port and username from the Overview page and download the project CA certificate. Limit database network access to the API service's outbound IP ranges and the machine applying migrations, where the selected plan supports access rules. [Aiven setup](https://aiven.io/docs/products/mysql/get-started) · [MySQL version selection](https://aiven.io/docs/products/mysql/howto/manage-mysql-version) · [Connection details](https://aiven.io/docs/products/mysql/howto/connect-from-mysql-workbench)

**Railway.** If using Railway, create a MySQL service with an 8.x image and a persistent volume mounted at `/var/lib/mysql`. Enable public TCP access for port 3306. The external hostname and assigned proxy port appear in `MYSQL_PUBLIC_URL`. Use those two values on Render. Configure MySQL with a server certificate valid for the external hostname and a CA trusted by the application. Confirm this works with the command below before running migrations. A TCP proxy alone does not configure MySQL server certificates. [Railway MySQL](https://docs.railway.com/databases/mysql)

Test the connection from a machine permitted by the database's network rules. Use the provider's public host and port, a local copy of the issuing CA, and the database user. The client will prompt for the password.

```sh
mysql --host=DB_HOST --port=DB_PORT --user=DB_USER --password --ssl-mode=VERIFY_IDENTITY --ssl-ca=ca.pem invoiceflow --execute="SELECT VERSION(), DATABASE()"
```

## 2. Configure the API and MCP service on Render

1. Push the InvoiceFlow directory as a repository root to your Git provider. Include both lockfiles, `render.yaml` and `client/vercel.json`. Keep local environment files out of Git.
2. In Render, create a Blueprint and select that repository. Review the proposed instance type and monthly cost before applying. Use `server` as the web service root. Render assigns the service an HTTPS origin, such as `https://your-api.onrender.com`. The same service accepts REST and MCP traffic. [Render Blueprint reference](https://render.com/docs/blueprint-spec) · [Render web services](https://render.com/docs/web-services)
3. In Render Environment, set `NODE_ENV=production`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=invoiceflow` and `DB_SSL=true`. Set `DB_SSL_CA` to the full issuing CA PEM, including its BEGIN and END lines, for a private CA such as Aiven's. Use the provider's assigned port. [Aiven TLS certificates](https://aiven.io/docs/platform/concepts/tls-ssl-certificates)
4. Supply a persistent random `JWT_SECRET` using Render's secret generator or a password manager. Configure any connector-specific settings listed in `server/.env.example`. Set `PUBLIC_SERVER_URL` to the canonical Render HTTPS origin and `CLIENT_URL` to the exact production Vercel origin, both without a trailing slash. Render supplies the process port.
5. Apply the migrations to the **dedicated** database before serving traffic. Use the Blueprint's migration step where configured. If your plan requires an external migration runner, set the same DB and TLS variables on a trusted machine, run the commands below from the repository root, then deploy the web service. Render supports a separate pre-deploy command on paid web services. Use the health check path from `render.yaml` to verify deployment. [Render deploy lifecycle](https://render.com/docs/deploys)

```sh
cd server
npm ci
npm run migrate
```

## 3. Publish the React app on Vercel

1. Import the same repository into Vercel. Set Root Directory to `client`, framework to Vite, install command to `npm ci`, build command to `npm run build`, and output directory to `dist`.
2. Add the following Production variables using the assigned Render origin, then build and deploy.

```dotenv
VITE_API_URL=https://your-api.onrender.com/api
VITE_MCP_URL=https://your-api.onrender.com/mcp
```

3. Copy the stable Vercel production origin into Render's `CLIENT_URL` and redeploy the API if that value changed. A change to either Vite variable requires a fresh frontend build. The SPA rewrite in `client/vercel.json` allows bookmarked invoice pages and public links to load directly. [Vercel Vite deployment](https://vercel.com/docs/frameworks/frontend/vite)

## 4. Verify the live deployment

1. Open the Render health check from `render.yaml`. Open the Vercel app, register an account, and save its business settings. Reload the settings page to check persistence and direct routing.
2. Open Integrations and follow the connection instructions for your workspace. In Claude, add the public HTTPS MCP URL exactly as shown, including `/mcp`. Configure its sign-in method as specified in the app. A direct browser GET does not perform the MCP initialization handshake. [Claude custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)
3. In Claude, ask for a draft for ABC Technologies with website development at ₹25,000 and maintenance at ₹5,000, one of each, 18% tax, due in 15 days. Check the tool result, then open the dashboard and verify that the stored draft totals ₹35,400. Edit one line, save and reload. Publish it, open its public URL in a signed-out browser, download the PDF, record a payment and check the INR dashboard totals. Keep the invoice number with the demo evidence.

## Hosting costs and limits

Published prices checked December 11, 2026. Estimates are in USD before tax. Account eligibility, usage, networking and regional plan choices can change the bill.

| Service | Budget and relevant limit |
| --- | --- |
| Vercel frontend | Hobby is listed at $0 for personal, noncommercial use. Pro starts at $20/month, with additional seats and excess usage subject to billing. [Plan pricing](https://vercel.com/pricing) · [Hobby terms](https://vercel.com/docs/plans/hobby) |
| Render API and MCP | The $0 web instance sleeps after 15 minutes of inactivity. Wake-up can take about a minute and interfere with a timed connector demonstration. Paid 512 MB web compute is listed at $7/month. Bandwidth and build allowances apply. [Render pricing](https://render.com/pricing) · [Free service limits](https://render.com/docs/free) |
| Aiven MySQL | New MySQL services start at $5/month on Developer, with 8 GB storage and a single node. Aiven retired its free MySQL tier for new services. [Aiven MySQL plan update](https://aiven.io/free-mysql-database-retired) |
| Railway MySQL alternative | Free provides $1/month in usage credit, has a 0.5 GB database volume and sleeps when idle. Services stop after the credit is consumed. Hobby is $5/month with $5 of metered usage included. External TCP traffic can incur egress charges. [Railway plans](https://docs.railway.com/pricing/free-plan) · [Railway MySQL networking](https://docs.railway.com/databases/mysql) |

For an eligible personal demonstration, a $0 Vercel frontend, a $7 Render instance and a $5 Aiven database would total approximately **$12/month** before extras. Check the amount displayed in each provider's console before provisioning. Claude account access is separate.
