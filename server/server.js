import { createApp } from './app.js';
import { config } from './config/env.js';
import { db } from './config/db.js';
const listener = createApp().listen(config.port, () =>
  console.log('InvoiceFlow listening on port', config.port),
);
for (const signal of ['SIGTERM', 'SIGINT'])
  process.once(signal, () =>
    listener.close(async () => {
      await db.end();
      process.exit(0);
    }),
  );
