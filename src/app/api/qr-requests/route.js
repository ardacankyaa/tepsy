export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { readRequestJson } from "@/lib/request-json.mjs";
import prisma from "@/lib/db";
import { requireStaffRole } from "@/lib/route-access.mjs";
import { recordAudit } from "@/lib/audit.mjs";

export async function GET(request) {
  const access = await requireStaffRole(request, prisma, ["ADMIN", "WAITER"]);
  if (access.denied) return access.denied;
  let orders;
  try {
    orders = await prisma.order.findMany({
      where: { status: "AWAITING_WAITER_APPROVAL", source: "QR" },
      orderBy: { createdAt: "asc" },
      include: {
        table: { select: { tableNumber: true } },
        items: { include: { menuItem: { select: { name: true } } } },
      },
    });
  } catch (error) {
    console.error("QR requests fetch failed:", error);
    return NextResponse.json({ error: "QR istekleri alınamadı." }, { status: 500 });
  }
  return NextResponse.json(
    orders.map((order) => ({
      id: order.id,
      tableLabel: order.table?.tableNumber || "?",
      submittedAt: order.createdAt,
      orderNotes: order.notes,
      items: order.items.map((item) => ({
        menuItemName: item.menuItemName || item.menuItem?.name || "",
        quantity: item.quantity,
        notes: item.notes,
      })),
    }))
  );
}

export async function PATCH(request) {
  const access = await requireStaffRole(request, prisma, ["ADMIN", "WAITER"]);
  if (access.denied) return access.denied;
  try {
    let body;
    try {
      body = await readRequestJson(request);
    } catch (error) {
      return NextResponse.json(
        { error: "Geçersiz JSON isteği.", code: "invalid-json" },
        { status: error?.status || 400 }
      );
    }
    const { id, action } = body || {};
    if (typeof id !== "string" || !id || !["APPROVE", "REJECT"].includes(action))
      return NextResponse.json({ error: "İstek geçersiz." }, { status: 400 });
    const nextStatus = action === "APPROVE" ? "PENDING" : "CANCELLED";
    const result = await prisma.$transaction(async (tx) => {
      const changed = await tx.order.updateMany({
        where: { id, source: "QR", status: "AWAITING_WAITER_APPROVAL" },
        data: { status: nextStatus },
      });
      if (changed.count !== 1) return null;
      const order = await tx.order.findUnique({
        where: { id },
        include: { table: { select: { status: true } } },
      });
      const tableStatus = order.table?.status === "BILL_REQUESTED" ? "BILL_REQUESTED" : "OCCUPIED";
      if (action === "APPROVE" && order.tableId) {
        const tableUpdate = await tx.table.updateMany({
          where: { id: order.tableId, isArchived: false },
          data: { status: tableStatus },
        });
        if (tableUpdate.count !== 1) throw new Error("qr-order-table-conflict");
      }
      await recordAudit(tx, request, "ORDER_UPDATED", id, {
        action: "status",
        itemId: null,
        previousStatus: "AWAITING_WAITER_APPROVAL",
        status: nextStatus,
        total: order.totalPrice,
      });
      return { id, tableId: order.tableId, status: nextStatus, tableStatus };
    });
    if (!result) return NextResponse.json({ error: "Bekleyen istek bulunamadı." }, { status: 409 });
    if (action === "APPROVE") {
      const { tableStatus, ...orderEvent } = result;
      global.io?.emit("order:new", orderEvent);
      if (result.tableId)
        global.io?.emit("table:update", { id: result.tableId, status: tableStatus });
    }
    global.io
      ?.to("role:ADMIN")
      .to("role:WAITER")
      .emit("qr:reviewed", { id: result.id, status: nextStatus });
    return NextResponse.json({ requestId: result.id, status: nextStatus });
  } catch (error) {
    if (error?.message === "qr-order-table-conflict")
      return NextResponse.json(
        { error: "Masa artık sipariş için kullanılamıyor." },
        { status: 409 }
      );
    console.error("QR review failed:", error);
    return NextResponse.json({ error: "İstek işlenemedi." }, { status: 500 });
  }
}
