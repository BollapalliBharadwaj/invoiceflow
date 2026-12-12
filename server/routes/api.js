import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authenticated } from '../middleware/auth.js';
import * as accounts from '../services/accounts.js';
import { profile } from '../repositories/accounts.js';
import * as clients from '../services/clients.js';
import * as invoices from '../controllers/invoices.js';
import { summary } from '../services/dashboard.js';
import { clientQuery, id, registerInput, loginInput } from '../validators/index.js';
export const api = Router();
const signInLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 35,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please try again later.' },
});
api.post('/auth/register', signInLimit, async (r, s) =>
  s.status(201).json(await accounts.register(registerInput.parse(r.body))),
);
api.post('/auth/login', signInLimit, async (r, s) => s.json(await accounts.login(loginInput.parse(r.body))));
api.get('/public/:token', invoices.publicView);
api.use(authenticated);
api.get('/me', async (r, s) => s.json(await profile(r.owner)));
api.patch('/me', async (r, s) => s.json(await accounts.updateProfile(r.owner, r.body)));
api.get('/integration', async (r, s) => s.json(await accounts.keyStatus(r.owner)));
api.post('/integration/key', async (r, s) => s.status(201).json(await accounts.issueKey(r.owner)));
api.delete('/integration/key', async (r, s) => {
  await accounts.revokeKey(r.owner);
  s.sendStatus(204);
});
api.get('/clients', async (r, s) => s.json(await clients.listClients(r.owner, clientQuery.parse(r.query))));
api.post('/clients', async (r, s) => s.status(201).json(await clients.addClient(r.owner, r.body)));
api.get('/clients/:id', async (r, s) => s.json(await clients.getClient(r.owner, id.parse(r.params.id))));
api.patch('/clients/:id', async (r, s) =>
  s.json(await clients.editClient(r.owner, id.parse(r.params.id), r.body)),
);
api.delete('/clients/:id', async (r, s) => {
  await clients.deleteClient(r.owner, id.parse(r.params.id));
  s.sendStatus(204);
});
api.get('/invoices', invoices.list);
api.post('/invoices', invoices.create);
api.get('/invoices/:id', invoices.detail);
api.patch('/invoices/:id', invoices.edit);
api.delete('/invoices/:id', invoices.change('delete'));
api.post('/invoices/:id/publish', invoices.change('publish'));
api.post('/invoices/:id/cancel', invoices.change('cancel'));
api.post('/invoices/:id/payments', invoices.payment);
api.post('/invoices/:id/paid', invoices.settle);
api.get('/dashboard', async (r, s) => s.json(await summary(r.owner)));
