// A settled or cancelled account has no bill left to bring. An open request would stay
// in the staff list and stop the next guests from asking for theirs.
export async function closeBillRequests(client, tableId) {
  const requests = await client.serviceRequest.findMany({
    where: { tableId, type: "BILL", status: "OPEN" },
    select: { id: true, tableId: true },
  });
  if (requests.length)
    await client.serviceRequest.updateMany({
      where: { id: { in: requests.map((entry) => entry.id) }, status: "OPEN" },
      data: { status: "RESOLVED", resolvedAt: new Date() },
    });
  return requests;
}

export function announceClosedBillRequests(io, requests) {
  for (const entry of requests)
    io?.to("role:ADMIN").to("role:WAITER").emit("service:resolved", entry);
}
