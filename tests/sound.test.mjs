import test from "node:test";
import assert from "node:assert/strict";
import soundEngine from "../src/lib/sound.mjs";

test("muted preference prevents AudioContext creation and sound playback", () => {
  const previous = globalThis.window;
  globalThis.window = {
    localStorage: { getItem: () => "false" },
    get AudioContext() {
      throw new Error("muted playback must not create an audio context");
    },
  };
  try {
    assert.equal(soundEngine.getContext(), null);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test("sounds wait for the screen update, but a stalled update holds them back only briefly", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const flush = async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
  };
  const played = [];
  let finish;
  soundEngine.afterUpdate(
    () => played.push("updated"),
    new Promise((resolve) => (finish = resolve))
  );
  t.mock.timers.tick(500);
  await flush();
  assert.deepEqual(played, []);
  finish();
  await flush();
  assert.deepEqual(played, []);
  t.mock.timers.tick(100);
  assert.deepEqual(played, ["updated"]);

  soundEngine.afterUpdate(() => played.push("stalled"), new Promise(() => {}));
  soundEngine.afterUpdate(() => played.push("failed"), Promise.reject(new Error("offline")));
  await flush();
  t.mock.timers.tick(100);
  assert.deepEqual(played, ["updated", "failed"]);
  t.mock.timers.tick(900);
  await flush();
  t.mock.timers.tick(100);
  assert.deepEqual(played, ["updated", "failed", "stalled"]);
});
