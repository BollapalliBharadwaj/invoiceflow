import React, { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import '@fontsource-variable/dm-sans';
import './styles.css';
import { AuthProvider } from './context/Auth';
import Workspace from './layouts/Workspace';
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import Invoices from './pages/Invoices';
import Clients, { ClientDetails } from './pages/Clients';
import Editor from './pages/Editor';
import InvoiceDetails, { PublicInvoice } from './pages/InvoiceDetails';
import Settings from './pages/Settings';
import Integrations from './pages/Integrations';
const Dashboard = lazy(() => import('./pages/Dashboard'));
function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<p className="notice">Loading workspace…</p>}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Auth key="login" />} />
            <Route path="/register" element={<Auth key="register" register />} />
            <Route path="/p/:token" element={<PublicInvoice />} />
            <Route element={<Workspace />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/invoices" element={<Invoices />} />
              <Route path="/invoices/new" element={<Editor />} />
              <Route path="/invoices/:id/edit" element={<Editor />} />
              <Route path="/invoices/:id" element={<InvoiceDetails />} />
              <Route path="/clients" element={<Clients />} />
              <Route path="/clients/:id" element={<ClientDetails />} />
              <Route path="/integrations" element={<Integrations />} />
              <Route path="/settings" element={<Settings />} />
            </Route>
            <Route
              path="*"
              element={
                <main className="empty">
                  <h1>Page not found</h1>
                  <Link className="btn" to="/">
                    Back to InvoiceFlow
                  </Link>
                </main>
              }
            />
          </Routes>
        </Suspense>
        <Toaster position="bottom-right" toastOptions={{ style: { fontFamily: 'inherit' } }} />
      </AuthProvider>
    </BrowserRouter>
  );
}
createRoot(document.getElementById('root')).render(<App />);
