import test from "node:test";
import assert from "node:assert/strict";
import { announceClosedBillRequests, closeBillRequests } from "../src/lib/bill-requests.mjs";

test("closing an account resolves only its open bill requests and tells waiters and owners", async () => {
  const writes = [];
  const client = {
    serviceRequest: {
      findMany: async ({ where }) => {
        assert.deepEqual(where, { tableId: "t1", type: "BILL", status: "OPEN" });
        return [{ id: "call-1", tableId: "t1" }];
      },
      updateMany: async (args) => writes.push(args),
    },
  };
  const closed = await closeBillRequests(client, "t1");
  assert.deepEqual(writes[0].where, { id: { in: ["call-1"] }, status: "OPEN" });
  assert.equal(writes[0].data.status, "RESOLVED");
  assert.ok(writes[0].data.resolvedAt instanceof Date);

  const rooms = [];
  const events = [];
  const io = {
    to(room) {
      rooms.push(room);
      return this;
    },
    emit: (name, data) => events.push([name, data]),
  };
  announceClosedBillRequests(io, closed);
  assert.deepEqual(rooms, ["role:ADMIN", "role:WAITER"]);
  assert.deepEqual(events, [["service:resolved", { id: "call-1", tableId: "t1" }]]);
  assert.doesNotThrow(() => announceClosedBillRequests(undefined, closed));
});

test("an account without a bill request writes nothing", async () => {
  const client = {
    serviceRequest: {
      findMany: async () => [],
      updateMany: () => assert.fail("no write expected"),
    },
  };
  assert.deepEqual(await closeBillRequests(client, "t1"), []);
});
