import React from 'react';
import { Link } from 'react-router-dom';
import { Cable, Check, FilePenLine, Wallet, MessageSquareText } from 'lucide-react';
import { Brand } from '../components/UI';
import { useAuth } from '../context/Auth';
export default function Landing() {
  const { user } = useAuth();
  return (
    <div className="landing">
      <header className="landing-nav">
        <Brand />
        <nav aria-label="Product navigation">
          <a href="#workflow">Workflow</a>
          <a href="#pricing">Pricing</a>
        </nav>
        <div className="actions">
          {!user && (
            <Link className="login-link" to="/login">
              Log in
            </Link>
          )}
          <Link className="btn primary" to={user ? '/dashboard' : '/register'}>
            {user ? 'Open workspace' : 'Get started'}
          </Link>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="hero-content">
            <div className="product-label">
              <Cable size={16} /> Claude-connected invoicing
            </div>
            <h1>
              From conversation
              <br />
              to invoice <em>in seconds.</em>
            </h1>
            <p>
              Describe the work in Claude. Review the draft, share a polished invoice, and track every payment
              in one workspace.
            </p>
            <div className="hero-actions">
              <Link className="btn primary" to={user ? '/dashboard' : '/register'}>
                {user ? 'Open workspace' : 'Create your workspace'}
              </Link>
              <a className="btn" href="#workflow">
                How it works
              </a>
            </div>
            <div className="hero-note">
              <Check size={15} /> No AI API key required
            </div>
          </div>
          <div className="hero-art" aria-label="Illustrated example of a Claude request and its invoice">
            <div className="example-caption">
              <i /> Invoice example
            </div>
            <div className="example-paper">
              <div className="paper-top">
                <img src="/mark.svg" alt="" />
                <span>INV–00001</span>
              </div>
              <div className="paper-title">Invoice</div>
              <div className="paper-client">
                <small>BILL TO</small>
                <b>ABC Technologies</b>
              </div>
              <div className="paper-lines">
                <div>
                  <span>Website development</span>
                  <b>₹25,000</b>
                </div>
                <div>
                  <span>Maintenance</span>
                  <b>₹5,000</b>
                </div>
                <div>
                  <span>Tax · 18%</span>
                  <b>₹5,400</b>
                </div>
              </div>
              <div className="paper-total">
                <span>Total due</span>
                <b>₹35,400</b>
              </div>
            </div>
            <div className="example-prompt">
              <span>
                <MessageSquareText size={20} />
              </span>
              <div>
                <small>Request in Claude</small>
                <p>“Invoice ABC for development and maintenance. Add 18% tax.”</p>
              </div>
            </div>
          </div>
        </section>
        <section id="workflow" className="landing-section">
          <div className="section-heading">
            <div className="kicker">The workflow</div>
            <h2>From the first draft to the final payment.</h2>
          </div>
          <div className="features">
            {[
              [
                Cable,
                'Create in Claude',
                'Connect your workspace through MCP. Describe the client, work, rates, and due date to create a saved draft.',
              ],
              [
                FilePenLine,
                'Make it yours',
                'Edit line items, taxes, discounts, and billing details. Publish a read-only link or download the invoice as a PDF.',
              ],
              [
                Wallet,
                'Track what’s due',
                'Record partial or full payments. See outstanding balances and overdue invoices in each currency.',
              ],
            ].map(([Icon, title, desc]) => (
              <article key={title}>
                <div className="feature-icon">
                  <Icon size={21} />
                </div>
                <h3>{title}</h3>
                <p>{desc}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="pricing" className="landing-section pricing">
          <div className="section-heading">
            <div className="kicker">Pricing preview</div>
            <h2>Plans for independent work.</h2>
            <p>Proposed plans for launch. The MVP workspace includes all invoicing tools.</p>
          </div>
          <div className="plans">
            {[
              ['Free', '₹0', '5 invoices per month'],
              ['Pro', '₹299', 'For freelancers and consultants'],
              ['Business', '₹799', 'For agencies and small businesses'],
            ].map(([name, price, desc]) => (
              <article key={name}>
                <h3>{name}</h3>
                <p>
                  <strong>{price}</strong> / month
                </p>
                <span>{desc}</span>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer>
        <Brand />
        <span>From conversation to invoice in seconds.</span>
      </footer>
    </div>
  );
}
