import test from "node:test";
import assert from "node:assert/strict";
import { lockedAccountDiscount, prepareDiscounts } from "../src/lib/account-discount.mjs";
import { PaymentRequestError } from "../src/lib/payment-request.mjs";

const parsed = { discountPercentBasisPoints: 1000, discountReason: "Manager approval" };

test("remaining discounted order accepts a second table payment after an earlier order closes", () => {
  const remainingOrder = {
    id: "second",
    status: "PENDING",
    totalPrice: "100.00",
    discountPercent: "10.00",
    discountAmount: "10.00",
    discountReason: parsed.discountReason,
    payments: [],
  };

  assert.deepEqual(prepareDiscounts([remainingOrder], parsed), []);
});

test("an existing unpaid discount cannot be silently changed", () => {
  const remainingOrder = {
    id: "second",
    status: "PENDING",
    totalPrice: "100.00",
    discountPercent: "10.00",
    discountAmount: "10.00",
    discountReason: parsed.discountReason,
    payments: [],
  };

  assert.throws(
    () => prepareDiscounts([remainingOrder], { ...parsed, discountPercentBasisPoints: 2000 }),
    (error) => error instanceof PaymentRequestError && error.status === 409
  );
});

test("an order added after a discounted payment receives the rest of the account discount", () => {
  const settled = {
    id: "first",
    status: "PENDING",
    totalPrice: "33.33",
    discountPercent: "10.00",
    discountAmount: "3.33",
    discountReason: parsed.discountReason,
    payments: [{ amountPaid: "10.00" }],
  };
  const added = { id: "second", status: "PENDING", totalPrice: "33.33", payments: [] };
  // 10% of 66.66 is 6.67: the added order carries the rounding of the whole bill.
  assert.deepEqual(
    prepareDiscounts([added, settled], parsed).map((entry) => [entry.orderId, entry.discountCents]),
    [["second", 334]]
  );
  assert.throws(
    () => prepareDiscounts([added, settled], { ...parsed, discountPercentBasisPoints: 500 }),
    (error) => error.code === "discount-locked"
  );
});

test("a request without a discount joins new orders to the discount already recorded", () => {
  const settled = {
    id: "first",
    totalPrice: "100.00",
    discountPercent: "10.00",
    discountAmount: "10.00",
    discountReason: "Manager approval",
    payments: [{ amountPaid: "40.00" }],
  };
  const added = { id: "second", totalPrice: "50.00", discountAmount: "0", payments: [] };
  const none = { discountPercentBasisPoints: 0, discountReason: null };
  assert.deepEqual(prepareDiscounts([settled, added], none), [
    {
      orderId: "second",
      discountCents: 500,
      discountPercent: "10.00",
      discountReason: "Manager approval",
    },
  ]);
  assert.deepEqual(prepareDiscounts([settled], none), []);
  assert.deepEqual(prepareDiscounts([added], none), []);

  // An order already paid at full price neither blocks the account nor moves its share.
  const fullPrice = { id: "third", totalPrice: "200.00", payments: [{ amountPaid: "5.00" }] };
  for (const request of [none, parsed])
    assert.deepEqual(
      prepareDiscounts([settled, fullPrice, added], request).map((entry) => [
        entry.orderId,
        entry.discountCents,
      ]),
      [["second", 500]]
    );

  // Two different recorded discounts leave no rate to join, so nothing is guessed.
  const other = { ...settled, id: "fourth", discountPercent: "20.00", discountAmount: "20.00" };
  assert.throws(
    () => prepareDiscounts([settled, other, added], none),
    (error) => error.code === "discount-locked" && error.status === 409
  );
  assert.deepEqual(prepareDiscounts([settled, other], none), []);
});

test("checkout reads the locked discount from the open account", () => {
  const paid = [{ amountPaid: 5 }];
  assert.equal(lockedAccountDiscount([]), null);
  assert.equal(lockedAccountDiscount([{ discountAmount: 0, payments: [] }]), null);
  assert.deepEqual(lockedAccountDiscount([{ discountAmount: 0, payments: paid }]), {
    basisPoints: 0,
    reason: null,
  });
  assert.deepEqual(
    lockedAccountDiscount([
      { discountAmount: 0, payments: [] },
      { discountPercent: 12.5, discountAmount: 5, discountReason: " Regular ", payments: [] },
    ]),
    { basisPoints: 1250, reason: "Regular" }
  );
});
