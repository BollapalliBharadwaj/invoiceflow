import React, { useState } from 'react';
import { Blocks, Copy, KeyRound, Unplug } from 'lucide-react';
import toast from 'react-hot-toast';
import { Head, Load, Field } from '../components/UI';
import { useData } from '../hooks/useData';
import { api, endpoint, copy, errorText } from '../services/api';
const tools = [
  ['create_invoice', 'Save a draft and resolve its client.'],
  ['list_invoices', 'Search and filter invoices.'],
  ['get_invoice', 'Read items, totals and payments.'],
  ['update_invoice', 'Edit draft billing details and lines.'],
  ['create_client', 'Save a billing contact.'],
  ['list_clients', 'Search workspace contacts.'],
  ['get_invoice_summary', 'Read totals separated by currency.'],
  ['mark_invoice_paid', 'Record a confirmed balance payment.'],
];
const prompt =
  'Create a draft for ABC Technologies in INR. Bill ₹25,000 for website development and ₹5,000 for maintenance, one of each. Add 18% tax, issue it today, and make it due in 15 days.';
export default function Integrations() {
  const state = useData('/integration'),
    [key, setKey] = useState(''),
    [busy, setBusy] = useState(false);
  async function manage(revoke) {
    if (
      state.data?.active &&
      !confirm(
        revoke
          ? 'Revoke the current connector key?'
          : 'Replace the current connector key? The previous key will stop working.',
      )
    )
      return;
    setBusy(true);
    try {
      if (revoke) {
        await api.delete('/integration/key');
        setKey('');
      } else setKey((await api.post('/integration/key')).data.key);
      state.reload();
      toast.success(revoke ? 'Key revoked' : 'Connector key generated');
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Head
        eyebrow="Workspace"
        title="Integrations"
        sub="Connect Claude to this workspace over Model Context Protocol."
      />
      <div className="integration-grid">
        <div>
          <section className="panel padded">
            <div className="integration-heading">
              <span className="feature-icon">
                <Blocks />
              </span>
              <div>
                <h2>Claude connector</h2>
                <p>Streamable HTTP · Workspace access</p>
              </div>
            </div>
            <Field label="MCP endpoint">
              <span className="copy-field">
                <input value={endpoint} readOnly />
                <button
                  className="icon-btn"
                  aria-label="Copy endpoint"
                  onClick={() => copy(endpoint, 'Endpoint copied')}
                >
                  <Copy size={17} />
                </button>
              </span>
            </Field>
            <Load state={state}>
              <p className="muted">
                {state.data?.active
                  ? state.data.last_used
                    ? 'Last authenticated MCP request · ' + state.data.last_used + ' UTC'
                    : 'Key issued. Awaiting the first authenticated request.'
                  : 'Generate a workspace key to authorize the connector.'}
              </p>
              <div className="actions">
                <button className="btn" onClick={() => manage(false)} disabled={busy}>
                  <KeyRound size={15} />
                  {state.data?.active ? 'Replace key' : 'Generate key'}
                </button>
                {state.data?.active && (
                  <button className="text-link danger" onClick={() => manage(true)} disabled={busy}>
                    <Unplug size={15} />
                    Revoke
                  </button>
                )}
              </div>
            </Load>
            {key && (
              <div className="key-reveal">
                <Field label="Connector key · displayed once">
                  <input readOnly value={key} onFocus={(e) => e.target.select()} />
                </Field>
                <button className="text-link" onClick={() => copy(key, 'Connector key copied')}>
                  <Copy size={14} />
                  Copy key
                </button>
                <button className="text-link" onClick={() => setKey('')}>
                  Hide
                </button>
              </div>
            )}
          </section>
          <section className="panel padded">
            <h2>Connect in Claude</h2>
            <ol className="steps">
              <li>
                Deploy the server at a public HTTPS URL on port 443. Copy the endpoint and generate a key
                above.
              </li>
              <li>
                In Claude, open <b>Customize → Connectors</b> and add a custom connector. A Team or Enterprise
                owner can add it in organization settings.
              </li>
              <li>
                Enter the endpoint and choose <b>API key</b>. Select <b>Authorization: Bearer</b> and paste
                the key without a prefix.
              </li>
              <li>
                Enable InvoiceFlow in a conversation and ask Claude to create a draft. Open the returned
                invoice link to review it.
              </li>
            </ol>
            <p className="muted">
              A shared organization connector grants its users access to the same InvoiceFlow workspace. Use a
              dedicated assignment workspace for a group demo.
            </p>
          </section>
          <section className="panel padded">
            <h2>Try a prompt</h2>
            {[prompt, 'Show my overdue INR invoices and their outstanding balances.'].map((p) => (
              <div className="prompt-card" key={p}>
                <p>{p}</p>
                <button
                  className="icon-btn"
                  aria-label="Copy example prompt"
                  onClick={() => copy(p, 'Prompt copied')}
                >
                  <Copy size={16} />
                </button>
              </div>
            ))}
          </section>
        </div>
        <aside>
          <section className="panel padded">
            <h2>Available tools</h2>
            <div className="tool-list">
              {tools.map(([name, text]) => (
                <div key={name}>
                  <code>{name}</code>
                  <small>{text}</small>
                </div>
              ))}
            </div>
          </section>
          <section className="panel padded">
            <h2>How it works</h2>
            <p className="muted">
              Claude interprets your request and calls an authenticated tool. InvoiceFlow validates the
              inputs, calculates amounts, and stores the result in MySQL. Both the app and Claude use the same
              business rules.
            </p>
            <p className="muted">
              Inference runs in your Claude session. InvoiceFlow makes no model API calls and incurs no
              internal AI inference charges.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
