'use strict';

var assert = require('node:assert/strict');
var test = require('node:test');
var inventory = require('../lib/inventory');
var ledger = require('../lib/ledger');
var orders = require('../lib/orders');

function dateOrder(id, date) {
  return { id: id, date: date, status: 'completed', items: [] };
}

test('FIXED BEHAVIOUR: allow selling exactly the last sellable unit', function () {
  var products = [{ id: 1, name: 'Ghee', stock: 1, reserved: 0 }];
  var items = [{ id: 1, qty: 1 }];

  assert.equal(inventory.check(products, items).ok, true);
});

test('FIXED BEHAVIOUR: cancelling an order returns its units to physical stock', function () {
  var db = {
    products: [{ id: 1, name: 'Ghee', stock: 0, reserved: 0 }],
    orders: [{
      id: 1007,
      status: 'pending',
      paymentMode: 'cash',
      items: [{ id: 1, qty: 2 }]
    }]
  };

  var result = orders.cancel(db, 1007, 'Test cancellation');

  assert.equal(result.ok, true);
  assert.equal(db.products[0].stock, 2);
  assert.equal(db.products[0].reserved, 0);
});

test('FIXED BEHAVIOUR: order history sorts mixed-format dates chronologically', function () {
  var db = { orders: [
    dateOrder(1004, '30/01/2022'),
    dateOrder(1008, '15/03/2022'),
    dateOrder(1001, '28/12/2021')
  ] };

  assert.deepEqual(orders.list(db, { status: 'all' }).map(function (order) {
    return order.id;
  }), [1008, 1004, 1001]);
});

test('FIXED BEHAVIOUR: date range filtering returns only orders within the range', function () {
  var db = { orders: [
    dateOrder(1004, '30/01/2022'),
    dateOrder(1008, '15/03/2022'),
    dateOrder(1001, '28/12/2021')
  ] };

  assert.deepEqual(orders.list(db, {
    status: 'all',
    from: '2022-03-01',
    to: '2022-03-31'
  }).map(function (order) {
    return order.id;
  }), [1008]);
});

test('FIXED BEHAVIOUR: string settlement amounts update khata totals numerically', function () {
  var db = {
    customers: [{
      id: 1,
      name: 'Test Customer',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200
    }],
    settlements: [],
    nextSettlementId: 501
  };

  var result = ledger.recordSettlement(db, 1, '500', 'cash', 'Test payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});
