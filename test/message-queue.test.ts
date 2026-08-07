import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MessageQueue } from "../src/worker/message-queue.js";

describe("MessageQueue", () => {
  it("entrega mensagens na ordem de enfileiramento", async () => {
    const queue = new MessageQueue();

    queue.enqueue({ run_id: "run-1", seq: 0, sku: "sku-a" });
    queue.enqueue({ run_id: "run-1", seq: 1, sku: "sku-b" });

    const first = await queue.dequeue();
    const second = await queue.dequeue();

    assert.equal(first.seq, 0);
    assert.equal(second.seq, 1);
  });

  it("bloqueia dequeue ate receber nova mensagem", async () => {
    const queue = new MessageQueue();

    const pending = queue.dequeue();
    let resolved = false;

    queue.enqueue({ run_id: "run-1", seq: 0, sku: "sku-a" });

    const message = await pending;
    resolved = true;

    assert.equal(resolved, true);
    assert.equal(message.sku, "sku-a");
  });
});
