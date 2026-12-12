import * as service from '../services/invoices.js';
import { createInput, editInput, id, invoiceQuery, paymentInput } from '../validators/index.js';
export const create = async (req, res) =>
  res.status(201).json(await service.createInvoice(req.owner, createInput.parse(req.body)));
export const list = async (req, res) =>
  res.json(await service.listInvoices(req.owner, invoiceQuery.parse(req.query)));
export const detail = async (req, res) =>
  res.json(await service.getInvoice(req.owner, id.parse(req.params.id)));
export const edit = async (req, res) =>
  res.json(await service.editInvoice(req.owner, id.parse(req.params.id), editInput.parse(req.body)));
export const change = (action) => async (req, res) =>
  res.json(await service.changeState(req.owner, id.parse(req.params.id), action));
export const payment = async (req, res) =>
  res
    .status(201)
    .json(await service.recordPayment(req.owner, id.parse(req.params.id), paymentInput.parse(req.body)));
export const settle = async (req, res) =>
  res.json(
    await service.recordPayment(
      req.owner,
      id.parse(req.params.id),
      paymentInput.omit({ amount: true }).parse(req.body),
      true,
    ),
  );
export const publicView = async (req, res) => res.json(await service.publicInvoice(req.params.token));
