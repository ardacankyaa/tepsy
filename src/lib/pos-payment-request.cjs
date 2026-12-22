function createPaymentRequest({
  tableId,
  paymentMethod,
  discountPercent,
  discountReason,
  idempotencyKey,
  partialAmount,
  selectedItems,
  tipAmount,
  expectedBalance,
}) {
  const percent = Number(discountPercent ?? 0);
  if (
    !tableId ||
    !["CASH", "CREDIT_CARD", "OTHER"].includes(paymentMethod) ||
    !idempotencyKey ||
    !Number.isFinite(percent) ||
    percent < 0 ||
    percent > 100
  )
    return null;
  const reason =
    discountReason === undefined ? "POS yüzde indirimi" : String(discountReason).trim();
  if (percent && (!reason || reason.length > 300)) return null;
  const payload = {
    tableId,
    paymentMethod,
    discountPercent: String(percent),
    discountReason: percent ? reason : null,
    idempotencyKey,
  };
  if (!percent) delete payload.discountReason;
  if (String(partialAmount || "").trim()) {
    const value = String(partialAmount).trim().replace(",", ".");
    if (!/^\d+(?:\.\d{1,2})?$/.test(value) || Number(value) <= 0) return null;
    payload.amountPaid = Number(value).toFixed(2);
  }
  if (selectedItems?.length) {
    if (
      payload.amountPaid ||
      selectedItems.some((s) => !s.orderItemId || !Number.isInteger(s.quantity) || s.quantity < 1)
    )
      return null;
    payload.selectedItems = selectedItems;
  }
  if (String(tipAmount || "").trim()) {
    const tip = String(tipAmount).trim().replace(",", ".");
    if (!/^\d+(?:\.\d{1,2})?$/.test(tip)) return null;
    payload.tipAmount = Number(tip).toFixed(2);
  }
  // Only a full settlement depends on the balance shown on screen.
  if (expectedBalance !== undefined && !payload.amountPaid && !payload.selectedItems)
    payload.expectedBalance = Number(expectedBalance).toFixed(2);
  return payload;
}

module.exports = { createPaymentRequest };
