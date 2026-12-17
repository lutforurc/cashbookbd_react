import { toast } from 'react-toastify';

const safe = (value: unknown) =>
  String(value ?? '-').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

/** A money receipt in its own window, ready to print or save as PDF. */
export const printReceipt = (p: Record<string, any>) => {
  const page = window.open('', '_blank', 'width=640,height=720');
  if (!page) {
    toast.error('Allow pop-ups to print the receipt.');
    return;
  }
  const lines = [
    ['Receipt no', `${String(p.client).toUpperCase()}-${p.id}`],
    ['Date', String(p.paid_on).slice(0, 10).split('-').reverse().join('/')],
    ['Received from', p.company],
    ['Phone', p.phone],
    ['Plan', p.plan],
    ['Months', p.billing_months],
    ['Method', p.payment_method],
    ['Reference', p.transaction_id],
    ['Amount', `${Number(p.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })} ${p.currency ?? 'BDT'}`],
  ];
  page.document.write(`<!doctype html><meta charset="utf-8"><title>Receipt ${safe(p.id)}</title>
<style>body{font:14px system-ui,sans-serif;padding:32px}h1{margin:0}table{width:100%;border-collapse:collapse;margin-top:24px}
td{border:1px solid #ccc;padding:8px}td:first-child{width:35%;color:#555}</style>
<h1>CashBookBD</h1><p>Money receipt</p>
<table>${lines.map(([k, v]) => `<tr><td>${safe(k)}</td><td><b>${safe(v)}</b></td></tr>`).join('')}</table>`);
  page.document.close();
  page.focus();
  page.print();
};
