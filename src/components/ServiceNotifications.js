"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellRing } from "lucide-react";
import { useApp } from "@/lib/AppContext";
import { useSocket } from "@/lib/socket-client";
import soundEngine from "@/lib/sound.mjs";
import { Dialog } from "@/components/ui/Workspace";

export default function ServiceNotifications({ enabled }) {
  const { lang } = useApp();
  const { socket } = useSocket();
  const tr = lang === "tr";
  const [calls, setCalls] = useState([]);
  const [qrCount, setQrCount] = useState(0);
  const [readyOrders, setReadyOrders] = useState([]);
  // The kitchen screen marks tickets ready itself and needs no notice about them.
  const showReady = usePathname() !== "/kitchen";
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let version = 0;
    const refresh = async () => {
      const current = ++version;
      try {
        const responses = await Promise.all([
          fetch("/api/service-requests", { cache: "no-store" }),
          fetch("/api/qr-requests", { cache: "no-store" }),
        ]);
        if (responses.some((response) => !response.ok)) throw new Error("requests-unavailable");
        const [services, orders] = await Promise.all(responses.map((response) => response.json()));
        if (!active || current !== version) return;
        setCalls(Array.isArray(services) ? services : []);
        setQrCount(Array.isArray(orders) ? orders.length : 0);
        setError(false);
      } catch {
        if (active && current === version) setError(true);
      }
    };
    const notify = () => {
      soundEngine.afterUpdate(() => soundEngine.playBillRequested(), refresh());
    };
    refresh();
    const timer = window.setInterval(refresh, 15000);
    socket?.on("service:request", notify);
    socket?.on("qr:request", notify);
    ["connect", "service:resolved", "qr:reviewed"].forEach((event) => socket?.on(event, refresh));
    window.addEventListener("service-requests:changed", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      socket?.off("service:request", notify);
      socket?.off("qr:request", notify);
      ["connect", "service:resolved", "qr:reviewed"].forEach((event) =>
        socket?.off(event, refresh)
      );
      window.removeEventListener("service-requests:changed", refresh);
    };
  }, [enabled, socket]);

  useEffect(() => {
    if (!enabled || !showReady) return;
    let active = true;
    let version = 0;
    let loading = false;
    const load = async () => {
      const current = ++version;
      loading = true;
      try {
        const response = await fetch("/api/orders?status=READY", { cache: "no-store" });
        if (!response.ok) throw new Error("ready-orders-unavailable");
        const rows = await response.json();
        if (!active || current !== version) return;
        const ready = (Array.isArray(rows) ? rows : [])
          .filter((order) => order.status === "READY")
          .map(({ id, status, table }) => ({ id, status, tableNumber: table?.tableNumber }))
          .reverse();
        // A ticket paid in advance has no open order; only its live notice exists.
        setReadyOrders((shown) => [...shown.filter((entry) => entry.status === "PAID"), ...ready]);
      } catch (error) {
        // Keep the notices on screen; the timer and the next connection try again.
        if (active && current === version) console.error("Ready orders could not load:", error);
      } finally {
        if (current === version) loading = false;
      }
    };
    const remove = (ids) =>
      setReadyOrders((shown) => shown.filter((entry) => !ids.includes(entry.id)));
    // A list requested before this event may not contain it, so ask for a new one.
    const reloadIfLoading = () => {
      if (loading) load();
    };
    const handleReady = (order) => {
      if (!order?.id) return;
      setReadyOrders((shown) => [...shown.filter((entry) => entry.id !== order.id), order]);
      soundEngine.afterUpdate(() => soundEngine.playReady());
      reloadIfLoading();
    };
    // Any staff member delivering, cancelling or settling the ticket clears the notice.
    const handleUpdate = (order) => {
      if (!["DELIVERED", "CANCELLED"].includes(order?.status)) return;
      remove([order.id]);
      reloadIfLoading();
    };
    const handlePayment = (payment) => {
      if (!payment?.paidOrderIds?.length) return;
      remove(payment.paidOrderIds);
      reloadIfLoading();
    };
    load();
    const timer = window.setInterval(load, 15000);
    socket?.on("connect", load);
    socket?.on("order:ready", handleReady);
    socket?.on("order:update", handleUpdate);
    socket?.on("payment:completed", handlePayment);
    return () => {
      active = false;
      window.clearInterval(timer);
      socket?.off("connect", load);
      socket?.off("order:ready", handleReady);
      socket?.off("order:update", handleUpdate);
      socket?.off("payment:completed", handlePayment);
    };
  }, [enabled, showReady, socket]);

  async function deliver(order) {
    const dismiss = () =>
      setReadyOrders((current) => current.filter((entry) => entry.id !== order.id));
    // A ticket paid in advance is already closed, so there is no status left to save.
    if (order.status === "PAID") return dismiss();
    setBusy(order.id);
    try {
      const response = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "DELIVERED" }),
      });
      // 409 means that another screen already moved the ticket on.
      if (!response.ok && response.status !== 409) throw new Error("deliver-failed");
      dismiss();
    } catch {
      setError(true);
    } finally {
      setBusy("");
    }
  }

  async function resolve(call) {
    setBusy(call.id);
    try {
      const response = await fetch("/api/service-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: call.id, action: "RESOLVE" }),
      });
      if (!response.ok) throw new Error("resolve-failed");
      setCalls((current) => current.filter((item) => item.id !== call.id));
      window.dispatchEvent(new Event("service-requests:changed"));
    } catch {
      setError(true);
    } finally {
      setBusy("");
    }
  }

  if (!enabled) return null;
  const readyNotices = showReady ? readyOrders : [];
  const total = calls.length + qrCount + readyNotices.length;
  const title = tr ? "Bekleyen istekler" : "Pending requests";
  return (
    <>
      <div className="service-notification-summary" aria-live="polite" aria-atomic="true">
        {(total > 0 || error) && (
          <button
            type="button"
            className="service-notification-trigger"
            onClick={() => setOpen(true)}
            aria-label={`${title}: ${total}${error ? (tr ? ", liste güncellenemedi" : ", refresh failed") : ""}`}
          >
            <BellRing size={19} aria-hidden="true" />
            <span>{tr ? "İstekler" : "Requests"}</span>
            <strong>{total || "!"}</strong>
          </button>
        )}
      </div>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={title}
        className="service-notification-dialog"
      >
        {error && (
          <p role="alert">
            {tr
              ? "İstekler güncellenemedi. Bağlantıyı kontrol edin; liste yeniden denenecek."
              : "Requests could not be updated. Check your connection; the list will retry."}
          </p>
        )}
        {readyNotices.map((order) => (
          <article className="service-notification-call" key={order.id}>
            <div>
              <strong>{order.tableNumber || (tr ? "Masa" : "Table")}</strong>
              <p>{tr ? "Sipariş hazır" : "Order ready"}</p>
            </div>
            <button
              type="button"
              disabled={Boolean(busy)}
              className="primary-action"
              onClick={() => deliver(order)}
            >
              {tr ? "Teslim edildi" : "Delivered"}
            </button>
          </article>
        ))}
        {calls.map((call) => (
          <article className="service-notification-call" key={call.id}>
            <div>
              <strong>{call.tableLabel}</strong>
              <p>
                {call.type === "BILL"
                  ? tr
                    ? "Hesap istendi"
                    : "Bill requested"
                  : tr
                    ? "Garson çağrısı"
                    : "Waiter call"}
              </p>
            </div>
            <button
              type="button"
              disabled={Boolean(busy)}
              className="primary-action"
              onClick={() => resolve(call)}
            >
              {call.type === "BILL"
                ? tr
                  ? "Kasaya ilet"
                  : "Send to checkout"
                : tr
                  ? "İlgilenildi"
                  : "Resolved"}
            </button>
          </article>
        ))}
        {qrCount > 0 && (
          <p>
            {qrCount} {tr ? "QR siparişi onay bekliyor." : "QR orders awaiting approval."}
          </p>
        )}
        {total === 0 && !error && <p>{tr ? "Bekleyen istek yok." : "No pending requests."}</p>}
        <Link
          href="/order"
          className="secondary-action service-notification-link"
          onClick={() => setOpen(false)}
        >
          {tr ? "Tüm istekleri aç" : "Open all requests"}
        </Link>
      </Dialog>
    </>
  );
}
