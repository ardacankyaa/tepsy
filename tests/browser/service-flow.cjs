const { createFixture, base, output } = require("./fixture.cjs");
const assert = require("node:assert/strict");
const path = require("node:path");

let browser;
(async () => {
  const fixture = await createFixture();
  browser = fixture.browser;
  const { page, failures } = fixture;
  const json = (route, body, status = 200) =>
    route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

  // Kitchen: a ticket paid in advance stays in the queue and can still be prepared.
  const createdAt = (minutes) => new Date(Date.now() - minutes * 60000).toISOString();
  const ticket = (id, name, minutes, extra = {}) => ({
    id,
    tableId: id,
    status: "PENDING",
    createdAt: createdAt(minutes),
    table: { id, tableNumber: name, section: "Salon" },
    items: [
      { id: `${id}-item`, quantity: 1, status: "PENDING", menuItemName: "Çay", unitPrice: 50 },
    ],
    ...extra,
  });
  const queue = [
    ticket("paid", "Peşin Masa", 8, { status: "PAID", paidTicketStatus: "PENDING" }),
    ticket("open", "Açık Masa", 2),
  ];
  const kitchenWrites = [];
  await page.route("**/api/orders?activeOnly=true&queue=kitchen", (route) => json(route, queue));
  await page.route("**/api/orders/paid", (route) => {
    const body = route.request().postDataJSON();
    kitchenWrites.push(body.status);
    if (body.status === "READY") queue.shift();
    else queue[0].paidTicketStatus = body.status;
    return json(route, { id: "paid", status: "PAID" });
  });
  await page.goto(base + "/kitchen");
  const cards = page.locator(".kds-ticket-card");
  await cards.first().filter({ hasText: "Peşin Masa" }).waitFor();
  await cards.first().filter({ hasText: "Ödendi" }).waitFor();
  assert.equal(await cards.nth(1).filter({ hasText: "Ödendi" }).count(), 0);
  await cards.first().click();
  await page.screenshot({ path: path.join(output, "kitchen-paid-ticket.png") });
  await page.locator(".kds-primary-action").click();
  await page.locator(".kds-ready-action").click();
  await page.waitForFunction(
    () => !document.querySelector(".kds-ticket-list")?.textContent.includes("Peşin Masa")
  );
  assert.deepEqual(kitchenWrites, ["PREPARING", "READY"]);

  // Waiter: a ready ticket is delivered from the table screen without losing the menu.
  const order = {
    id: "ready-order",
    tableId: "t0",
    status: "READY",
    createdAt: createdAt(5),
    totalPrice: 50,
    payments: [],
    items: [{ id: "ri", quantity: 1, unitPrice: 50, status: "READY", menuItemName: "Çay" }],
  };
  await page.route("**/api/orders?tableId=t0&activeOnly=true", (route) => json(route, [order]));
  await page.route("**/api/orders/ready-order", (route) => {
    assert.deepEqual(route.request().postDataJSON(), { status: "DELIVERED" });
    order.status = "DELIVERED";
    return json(route, order);
  });
  await page.goto(base + "/order/t0");
  await page.locator(".service-product-tile").first().waitFor();
  let release;
  const held = new Promise((resolve) => (release = resolve));
  let refreshing;
  const refreshStarted = new Promise((resolve) => (refreshing = resolve));
  await page.route("**/api/categories", async (route) => {
    refreshing();
    await held;
    await route.fallback();
  });
  const deliver = page
    .locator(".service-order-dock")
    .getByRole("button", { name: "Teslim edildi olarak işaretle", exact: true });
  await deliver.waitFor();
  await page.screenshot({ path: path.join(output, "waiter-ready-order.png") });
  await deliver.click();
  await refreshStarted;
  assert.ok(
    (await page.locator(".service-product-tile").count()) > 0,
    "a live refresh must keep the products on screen"
  );
  release();
  await deliver.waitFor({ state: "detached" });
  await page.locator(".service-order-dock").getByText("Teslim edildi", { exact: true }).waitFor();

  // Checkout: decimal comma in the drawer count, and a balance that changed meanwhile.
  let shift = null;
  const shiftWrites = [];
  await page.route("**/api/pos/shift", (route) => {
    if (route.request().method() === "POST") {
      shiftWrites.push(route.request().postDataJSON());
      shift = { id: "s", status: "OPEN", openingCash: "250.50", openedAt: createdAt(0) };
      return json(route, shift, 201);
    }
    return json(route, { currentShift: shift });
  });
  const table = {
    id: "t0",
    tableNumber: "Masa 001",
    section: "Salon",
    status: "OCCUPIED",
    capacity: 4,
    posX: 10,
    posY: 10,
    width: 96,
    height: 96,
    shape: "SQUARE",
    orders: [
      {
        id: "a",
        status: "DELIVERED",
        totalPrice: 100,
        discountPercent: 0,
        discountAmount: 0,
        discountReason: null,
        payments: [],
        items: [
          { id: "ai", quantity: 1, unitPrice: 100, status: "DELIVERED", menuItemName: "Çay" },
        ],
      },
    ],
  };
  await page.route("**/api/tables", (route) => json(route, [table]));
  const payments = [];
  await page.route("**/api/pos/payment", (route) => {
    payments.push(route.request().postDataJSON());
    // Meanwhile another till took a discounted part payment and a waiter added an order.
    Object.assign(table.orders[0], {
      discountPercent: 10,
      discountAmount: 10,
      discountReason: "Onaylı",
      payments: [{ id: "p", amountPaid: 40 }],
    });
    table.orders.unshift({
      ...table.orders[0],
      id: "b",
      discountPercent: 0,
      discountAmount: 0,
      discountReason: null,
      payments: [],
      items: [{ id: "bi", quantity: 1, unitPrice: 100, status: "PENDING", menuItemName: "Kahve" }],
    });
    return json(route, { code: "balance-changed", error: "sunucu iletisi" }, 409);
  });
  await page.goto(base + "/pos");
  await page.getByRole("button", { name: "Liste", exact: true }).click();
  await page.locator(".pos-table-card").first().click();
  await page.getByRole("button", { name: "Kasa vardiyası aç", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Kasa vardiyasını aç", exact: true });
  await dialog.locator("input").fill("250,50");
  await dialog.getByRole("button", { name: "Vardiyayı aç", exact: true }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(shiftWrites, [{ openingCash: "250.50" }]);

  await page.getByRole("button", { name: "NAKİT", exact: true }).click();
  await page.getByText(/Hesap siz tahsilatı başlatmadan değişti/).waitFor();
  assert.equal(payments[0].expectedBalance, "100.00");
  assert.equal(payments[0].discountPercent, "0");
  // The live refresh brings the recorded discount and locks it on this screen as well.
  const percent = page.locator(".pos-discount-fields input").first();
  const reason = page.locator(".pos-discount-fields input").nth(1);
  assert.equal(await percent.inputValue(), "10");
  assert.equal(await reason.inputValue(), "Onaylı");
  assert.equal(await percent.isDisabled(), true);
  assert.equal(await reason.isDisabled(), true);
  await page.screenshot({ path: path.join(output, "checkout-balance-changed.png") });

  // The preview carries the same discount, paid and remaining amounts as the panel.
  await page.locator(".pos-preview-button").click();
  const receipt = page.locator("#printable-receipt");
  await receipt.waitFor();
  const text = await receipt.innerText();
  for (const amount of ["200,00", "20,00", "40,00", "140,00"])
    assert.ok(text.includes(amount), `${amount} is missing from the bill preview: ${text}`);

  await page.keyboard.press("Escape");
  await receipt.waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "NAKİT", exact: true }).click();
  await page.waitForFunction(() => document.querySelector(".pos-checkout-panel"));
  for (let i = 0; payments.length < 2 && i < 50; i++) await page.waitForTimeout(100);
  assert.equal(payments[1].discountPercent, "10");
  assert.equal(payments[1].discountReason, "Onaylı");
  assert.equal(payments[1].expectedBalance, "140.00");

  assert.deepEqual(failures, []);
  console.log(
    "PASS: paid kitchen ticket, waiter delivery, steady live refresh, decimal comma, changed balance and bill preview"
  );
})()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
  });
