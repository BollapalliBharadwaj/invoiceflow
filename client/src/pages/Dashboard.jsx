import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { FileText, Wallet, Clock3, CalendarClock, Plus, UsersRound, Blocks } from 'lucide-react';
import { useAuth } from '../context/Auth';
import { useData } from '../hooks/useData';
import { money } from '../utils/format';
import { Head, Load, InvoiceTable, Empty } from '../components/UI';
const colors = {
  draft: '#a4a7bc',
  sent: '#6552ce',
  paid: '#22896a',
  overdue: '#cb6749',
  cancelled: '#c8cbd3',
};
const metrics = [
  ['invoiced', 'Total invoiced', FileText],
  ['received', 'Payments received', Wallet],
  ['outstanding', 'Outstanding', Clock3],
  ['overdue', 'Overdue', CalendarClock],
];
export default function Dashboard() {
  const { user } = useAuth(),
    state = useData('/dashboard'),
    integration = useData('/integration'),
    [currency, setCurrency] = useState(user.currency);
  const d = state.data,
    totals = d?.totals.find((v) => v.currency === currency),
    distribution = d?.distribution.filter((v) => v.currency === currency) || [];
  const months = Array.from({ length: 6 }, (_, i) => {
    const now = new Date();
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1));
    const month = date.toISOString().slice(0, 7),
      amount = d?.revenue.find((row) => row.month === month && row.currency === currency)?.amount || '0.00';
    return {
      label: date.toLocaleDateString('en', { month: 'short', timeZone: 'UTC' }),
      amount: Number(amount),
      exact: amount,
    };
  });
  return (
    <>
      <Head
        eyebrow="Workspace"
        title="Overview"
        sub={'An overview of invoicing and payments for ' + (user.business_name || user.name) + '.'}
      >
        <Link className="btn primary" to="/invoices/new">
          <Plus size={17} />
          New invoice
        </Link>
      </Head>
      <Load state={state}>
        {d && (
          <>
            <div className="section-toolbar">
              <h2>Financial overview</h2>
              <select
                aria-label="Dashboard currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                {[...new Set([user.currency, currency, ...d.totals.map((x) => x.currency)])].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="metrics">
              {metrics.map(([key, label, Icon]) => (
                <article key={key} className={'metric ' + key}>
                  <div>
                    <span>{label}</span>
                    <Icon size={18} />
                  </div>
                  <strong>{money(totals?.[key], currency)}</strong>
                </article>
              ))}
            </div>
            <div className="chart-grid">
              <section className="panel">
                <div className="panel-title">
                  <h2>Revenue</h2>
                  <span>Last 6 months · {currency}</span>
                </div>
                <div className="chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={months} margin={{ left: 0, right: 16, top: 12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="revenue-fill" x1="0" x2="0" y1="0" y2="1">
                          <stop offset="0%" stopColor="#8875ed" stopOpacity=".38" />
                          <stop offset="100%" stopColor="#8875ed" stopOpacity=".01" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#e5e6ef" />
                      <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fontSize: 12, fill: '#64677c' }}
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        tick={{ fontSize: 12, fill: '#64677c' }}
                        tickFormatter={(n) => Intl.NumberFormat('en', { notation: 'compact' }).format(n)}
                      />
                      <Tooltip formatter={(_n, _name, p) => [money(p.payload.exact, currency), 'Received']} />
                      <Area
                        type="monotone"
                        dataKey="amount"
                        stroke="#6352c8"
                        strokeWidth={3}
                        fill="url(#revenue-fill)"
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </section>
              <section className="panel">
                <div className="panel-title">
                  <h2>Invoice status</h2>
                  <span>{currency}</span>
                </div>
                {distribution.length ? (
                  <div className="distribution">
                    <div className="donut">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={distribution}
                            dataKey="count"
                            nameKey="label"
                            innerRadius="68%"
                            outerRadius="95%"
                            isAnimationActive={false}
                          >
                            {distribution.map((s) => (
                              <Cell key={s.label} fill={colors[s.label]} />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <strong>{totals.invoice_count}</strong>
                    </div>
                    <div>
                      {distribution.map((s) => (
                        <div key={s.label} className="legend">
                          <i style={{ background: colors[s.label] }} />
                          {s.label}
                          <b>{s.count}</b>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <Empty title="No invoices yet">Status counts appear here for {currency}.</Empty>
                )}
              </section>
            </div>
            <section className="panel">
              <div className="panel-title">
                <div>
                  <h2>Recent invoices</h2>
                  <span>
                    {d.invoice_count} {d.invoice_count === 1 ? 'invoice' : 'invoices'} across currencies
                  </span>
                </div>
                <Link className="text-link" to="/invoices">
                  View all
                </Link>
              </div>
              <InvoiceTable rows={d.recent} compact />
            </section>
            <div className="quick">
              <Link to="/clients">
                <UsersRound size={19} />
                <span>Manage clients</span>
                <b>{d.client_count}</b>
              </Link>
              <Link to="/integrations">
                <Blocks size={19} />
                <span>Claude integration</span>
                <small>
                  {integration.data?.last_used
                    ? 'Key used by MCP client'
                    : integration.data?.active
                      ? 'Key issued'
                      : 'Configure'}
                </small>
              </Link>
            </div>
          </>
        )}
      </Load>
    </>
  );
}
