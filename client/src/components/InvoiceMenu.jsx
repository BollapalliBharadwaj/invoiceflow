import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import Modal from './Modal';
import { Load } from './UI';
import { useData } from '../hooks/useData';
import { api, copy, errorText } from '../services/api';
import { PaymentForm, pdf } from '../pages/InvoiceDetails';
export default function InvoiceMenu({ record, onClose, onChanged }) {
  const state = useData('/invoices/' + record.id),
    [pay, setPay] = useState(false),
    [busy, setBusy] = useState(false),
    i = state.data;
  async function publish() {
    setBusy(true);
    try {
      await api.post('/invoices/' + record.id + '/publish');
      toast.success('Invoice published');
      onChanged();
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={pay ? 'Record payment' : record.invoice_number} onClose={onClose}>
      <Load state={state}>
        {i &&
          (pay ? (
            <PaymentForm i={i} onSave={onChanged} />
          ) : (
            <div className="form-body">
              <p>{i.client_name}</p>
              <div className="actions">
                <Link className="btn" to={'/invoices/' + i.id}>
                  View invoice
                </Link>
                <button className="btn" onClick={() => pdf(i)}>
                  Download PDF
                </button>
                {i.status === 'draft' && (
                  <>
                    <Link className="btn" to={'/invoices/' + i.id + '/edit'}>
                      Edit draft
                    </Link>
                    <button disabled={busy} className="btn primary" onClick={publish}>
                      Publish invoice
                    </button>
                  </>
                )}
                {i.status === 'sent' && (
                  <button className="btn primary" onClick={() => setPay(true)}>
                    Record payment
                  </button>
                )}
                {i.public_token && (
                  <button
                    className="btn"
                    onClick={() => copy(location.origin + '/p/' + i.public_token, 'Public link copied')}
                  >
                    Copy public link
                  </button>
                )}
              </div>
            </div>
          ))}
      </Load>
    </Modal>
  );
}
