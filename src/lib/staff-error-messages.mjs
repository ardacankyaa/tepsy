import { orderRejectionMessage } from "./order-idempotency.mjs";

// Server errors carry a stable code; staff screens show it in the selected language.
const MESSAGES = {
  "balance-changed": [
    "Hesap siz tahsilatı başlatmadan değişti ve ödeme kaydedilmedi. Tutar yenilendi; kontrol edip yeniden deneyin. Önceki tutarı zaten aldıysanız özel ödeme olarak kaydedin.",
    "The account changed before this payment and nothing was recorded. The amount has been refreshed; check it and try again. If you already collected the earlier amount, record it as a custom payment.",
  ],
  overpayment: [
    "Tutar kalan hesabı aşıyor. Yenilenen tutarı kontrol edin.",
    "The amount exceeds the remaining balance. Check the refreshed amount.",
  ],
  "no-balance": ["Bu hesapta ödenecek tutar kalmadı.", "This account has no remaining balance."],
  "no-payable-orders": [
    "Ödeme yapılacak açık sipariş bulunamadı.",
    "There is no open order to pay.",
  ],
  "discount-locked": [
    "İlk tahsilattan sonra indirim değiştirilemez.",
    "The discount cannot be changed after the first payment.",
  ],
  "invalid-discount": [
    "İndirim 0 ile 100 arasında olmalıdır.",
    "The discount must be between 0 and 100.",
  ],
  "discount-reason-required": ["İndirim için açıklama yazın.", "Enter a reason for the discount."],
  "invalid-payment": ["Tahsilat tutarı geçersiz.", "The payment amount is invalid."],
  "invalid-money": ["Tutar geçersiz. Örnek: 125,50", "The amount is invalid. Example: 125.50"],
  "negative-money": ["Tutar negatif olamaz.", "The amount cannot be negative."],
  "money-precision": [
    "Tutar en fazla iki ondalık basamak içerebilir.",
    "The amount can have at most two decimal places.",
  ],
  "invalid-tip": ["Bahşiş tutarı çok yüksek.", "The tip is too high."],
  "tip-exceeds-bill": ["Bahşiş hesap tutarını aşamaz.", "The tip cannot exceed the bill amount."],
  "item-already-paid": [
    "Seçilen ürün adedi artık ödenebilir değil. Hesap yenilendi.",
    "The selected quantity can no longer be paid. The account has been refreshed.",
  ],
  "item-conflict": [
    "Ürün aynı anda başka bir ekranda değiştirildi. Yeniden deneyin.",
    "The item was changed on another screen at the same time. Try again.",
  ],
  "order-conflict": [
    "Sipariş aynı anda başka bir ekranda değiştirildi. Yeniden deneyin.",
    "The order was changed on another screen at the same time. Try again.",
  ],
  "unallocated-payment": [
    "Bu siparişte tutar bazlı ödeme var. Kalanı özel tutarla tahsil edin.",
    "This order has amount-only payments. Collect the rest with a custom amount.",
  ],
  "closed-order": [
    "Ödenmiş veya iptal edilmiş sipariş değiştirilemez.",
    "Paid or cancelled orders cannot be changed.",
  ],
  "partially-paid-order": [
    "Ödeme alınmış siparişten ürün kaldırılamaz.",
    "Items cannot be removed from an order with recorded payments.",
  ],
  "paid-order-cancellation": [
    "Ödeme alınmış sipariş iptal edilemez; iade kaydı oluşturun.",
    "An order with payments cannot be cancelled; record a refund.",
  ],
  "invalid-transition": [
    "Sipariş başka bir ekranda ilerletildi. Yenilenen durumu kontrol edin.",
    "The order moved on from another screen. Check its refreshed status.",
  ],
  "shift-not-open": [
    "Bu işlem için açık kasa vardiyası gerekir.",
    "An open cash shift is required.",
  ],
  "shift-already-open": ["Açık kasa vardiyası zaten var.", "A cash shift is already open."],
  "shift-already-closed": [
    "Vardiya daha önce farklı sayımla kapatıldı.",
    "The shift was already closed with a different count.",
  ],
  "shift-not-active": [
    "Yalnızca etkin kasa vardiyası kapatılabilir.",
    "Only the active cash shift can be closed.",
  ],
  "shift-conflict": [
    "Vardiya aynı anda değiştirildi; yeniden deneyin.",
    "The shift was changed at the same time; try again.",
  ],
  "over-refund": [
    "İade tutarı kalan tahsilatı aşıyor.",
    "The refund exceeds the remaining collected amount.",
  ],
  "insufficient-drawer": [
    "Kasadaki kayıtlı nakit bu iade için yetersiz.",
    "The recorded drawer cash does not cover this refund.",
  ],
  "refund-currency": [
    "İadenin para birimi mevcut kasayla eşleşmiyor.",
    "The refund currency does not match the current drawer.",
  ],
  "terminal-selection-unsupported": [
    "Ürün seçerek veya bahşişli tahsilat bu terminale aktarılamaz. Terminalde tamamlayıp Diğer yöntemiyle kaydedin.",
    "Item or tip payments cannot be sent to this terminal. Complete it on the terminal and record it as Other.",
  ],
  "session-required": ["Oturum gerekli. Yeniden giriş yapın.", "Sign in again to continue."],
  forbidden: ["Bu işlem rolünüz için açık değil.", "Your role cannot perform this action."],
};

export function staffErrorMessage(result, lang) {
  const isTr = lang !== "en";
  const known = Object.hasOwn(MESSAGES, result?.code) ? MESSAGES[result.code] : null;
  if (known) return known[isTr ? 0 : 1];
  return orderRejectionMessage(result?.code, isTr) || result?.error || null;
}
