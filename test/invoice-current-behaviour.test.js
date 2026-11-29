'use strict';

var assert = require('node:assert/strict');
var test = require('node:test');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var reports = require('../lib/reports');

function sampleOrder() {
  var items = [{
    id: 1,
    sku: 'RICE-1',
    name: 'Rice',
    hsn: '1006',
    price: 600,
    qty: 1
  }];
  var totals = pricing.computeTotals(items, 'SAVE10');

  return {
    id: 42,
    date: '01/01/2025',
    customer: 'Test customer',
    paymentMode: 'cash',
    status: 'completed',
    coupon: 'SAVE10',
    items: items,
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  };
}

test('CURRENT BEHAVIOUR: ledger applies HSN GST after subtotal discount', function () {
  var order = sampleOrder();
  var ledgerTotals = pricing.computeTotals(order.items, order.coupon);

  assert.equal(ledgerTotals.subtotal, 600);
  assert.equal(ledgerTotals.discount, 60);
  assert.equal(ledgerTotals.tax, 27);
  assert.equal(ledgerTotals.cgst, 13.5);
  assert.equal(ledgerTotals.sgst, 13.5);
  assert.equal(ledgerTotals.total, 567);
});

test('FIXED BEHAVIOUR: invoice uses HSN GST and discounts subtotal before tax', function () {
  var order = sampleOrder();
  var figures = invoice.computeInvoiceFigures(order);

  assert.equal(figures.subtotal, 600);
  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.rows[0].discount, 60);
  assert.equal(figures.rows[0].taxable, 540);
  assert.equal(figures.rows[0].lineTax, 27);
  assert.equal(figures.tax, 27);
  assert.equal(figures.discount, 60);
  assert.equal(figures.total, 567);
  assert.equal(figures.cgst, 13.5);
  assert.equal(figures.sgst, 13.5);
});

test('FIXED BEHAVIOUR: GST reconciliation matches invoice and ledger', function () {
  var order = sampleOrder();
  var result = reports.getGstReconciliation({ orders: [order] });

  assert.equal(result.totalChecked, 1);
  assert.equal(result.mismatchCount, 0);
  assert.equal(result.totalDelta, 0);
  assert.equal(result.rows[0].ledgerTax, 27);
  assert.equal(result.rows[0].invoiceTax, 27);
  assert.equal(result.rows[0].ledgerTotal, 567);
  assert.equal(result.rows[0].invoiceTotal, 567);
  assert.equal(result.rows[0].delta, 0);
  assert.equal(result.rows[0].matched, true);
});
