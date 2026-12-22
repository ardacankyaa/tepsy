import test from "node:test";
import assert from "node:assert/strict";
import { staffErrorMessage } from "../src/lib/staff-error-messages.mjs";

test("known server errors are shown in the selected language", () => {
  const rejected = { code: "overpayment", error: "Payment amount exceeds the remaining balance." };
  assert.match(staffErrorMessage(rejected, "tr"), /kalan hesabı aşıyor/);
  assert.match(staffErrorMessage(rejected, "en"), /exceeds the remaining balance/);
  const turkishOnly = {
    code: "shift-not-open",
    error: "Tahsilat için açık kasa vardiyası gerekir.",
  };
  assert.match(staffErrorMessage(turkishOnly, "en"), /open cash shift/);
  assert.match(staffErrorMessage({ code: "archived-table" }, "en"), /archived/);
});

test("unknown errors keep the server text and missing bodies stay empty", () => {
  assert.equal(
    staffErrorMessage({ code: "new-code", error: "Sunucu iletisi" }, "en"),
    "Sunucu iletisi"
  );
  assert.equal(staffErrorMessage({ code: "constructor" }, "tr"), null);
  assert.equal(staffErrorMessage(null, "tr"), null);
});
