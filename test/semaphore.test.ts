import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Semaphore } from "../src/util/semaphore.js";

describe("Semaphore", () => {
  it("limita execucoes simultaneas", async () => {
    const semaphore = new Semaphore(2);
    let inFlight = 0;
    let maxInFlight = 0;

    const task = async () => {
      await semaphore.run(async () => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 20));
        inFlight -= 1;
      });
    };

    await Promise.all([task(), task(), task(), task()]);

    assert.equal(maxInFlight, 2);
  });
});
