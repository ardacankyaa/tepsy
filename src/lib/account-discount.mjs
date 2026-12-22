import {
  allocateAccountDiscount,
  basisPointsToPercent,
  discountPercentToBasisPoints,
  moneyToCents,
} from "./finance.mjs";
import { PaymentRequestError } from "./payment-errors.mjs";

const hasDiscount = (order) => moneyToCents(order.discountAmount ?? "0") > 0;
const hasPayment = (order) => (order.payments || []).length > 0;
const canJoin = (order) => !hasDiscount(order) && !hasPayment(order);
const cleanReason = (value) => String(value || "").trim() || null;

// The discount an open account can no longer change: the recorded one, or none once a
// payment was taken without a discount. Null while the cashier may still choose.
export function lockedAccountDiscount(orders) {
  const recorded = orders.find(hasDiscount);
  if (recorded)
    return {
      basisPoints: discountPercentToBasisPoints(recorded.discountPercent ?? "0"),
      reason: cleanReason(recorded.discountReason),
    };
  return orders.some(hasPayment) ? { basisPoints: 0, reason: null } : null;
}

// Discount shares to save with a payment. An order added after the discount was recorded
// joins it, also when the request carries no discount because its screen was out of date.
export function prepareDiscounts(orders, parsed) {
  const requested = parsed.discountPercentBasisPoints;
  if (requested === 0 && !orders.some(canJoin)) return [];
  const locked = lockedAccountDiscount(orders);
  const { basisPoints, reason } = locked || {
    basisPoints: requested,
    reason: parsed.discountReason,
  };
  const recordedMatch = orders
    .filter(hasDiscount)
    .every(
      (order) =>
        discountPercentToBasisPoints(order.discountPercent ?? "0") === basisPoints &&
        cleanReason(order.discountReason) === reason
    );
  const requestMatches =
    requested === 0 || (requested === basisPoints && parsed.discountReason === reason);
  if (!requestMatches || !recordedMatch)
    throw new PaymentRequestError(
      409,
      "discount-locked",
      "İlk tahsilattan sonra indirim değiştirilemez."
    );
  if (basisPoints === 0) return [];

  const discountPercent = basisPointsToPercent(basisPoints);
  return allocateAccountDiscount(orders, discountPercent).map((allocation) => ({
    ...allocation,
    discountPercent,
    discountReason: reason,
  }));
}
