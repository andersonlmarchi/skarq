import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RunManager } from "../src/domain/run-manager.js";

describe("RunManager", () => {
  it("registra mensagens e ignora duplicatas", () => {
    const manager = new RunManager();
    const message = { run_id: "run-1", seq: 0, sku: "sku-a" };

    const first = manager.registerMessage(message);
    const second = manager.registerMessage(message);

    assert.equal(first.duplicate, false);
    assert.equal(second.duplicate, true);

    const status = manager.getRunStatus("run-1");
    assert.equal(status?.received, 1);
    assert.equal(status?.duplicate_count, 1);
  });

  it("nao fica pronto para callback sem total esperado", () => {
    const manager = new RunManager();

    manager.registerMessage({ run_id: "run-1", seq: 0, sku: "sku-a" });
    manager.markProcessed("run-1", { seq: 0, sku: "sku-a", price: 10, stock: 1 });

    assert.equal(manager.isReadyForCallback("run-1"), false);
  });

  it("monta callback quando received e processed atingem o total", () => {
    const manager = new RunManager();
    const runId = "run-1";

    manager.setExpectedTotal(runId, 2);
    manager.registerMessage({ run_id: runId, seq: 1, sku: "sku-b" });
    manager.registerMessage({ run_id: runId, seq: 0, sku: "sku-a" });
    manager.markProcessed(runId, { seq: 1, sku: "sku-b", price: 20, stock: 2 });
    manager.markProcessed(runId, { seq: 0, sku: "sku-a", price: 10, stock: 1 });

    assert.equal(manager.isReadyForCallback(runId), true);

    const payload = manager.tryBuildCallbackPayload(runId, "cid-1");
    assert.ok(payload);
    assert.equal(payload.result.length, 2);
    assert.deepEqual(
      payload.result.map((item) => item.seq),
      [0, 1],
    );
  });

  it("libera callback apos falha e permite nova tentativa", () => {
    const manager = new RunManager();
    const runId = "run-1";

    manager.setExpectedTotal(runId, 1);
    manager.registerMessage({ run_id: runId, seq: 0, sku: "sku-a" });
    manager.markProcessed(runId, { seq: 0, sku: "sku-a", price: 10, stock: 1 });

    const payload = manager.tryBuildCallbackPayload(runId, "cid-1");
    assert.ok(payload);

    manager.releaseCallback(runId);
    assert.equal(manager.isReadyForCallback(runId), true);

    const retryPayload = manager.tryBuildCallbackPayload(runId, "cid-1");
    assert.ok(retryPayload);

    manager.confirmCallback(runId);
    assert.equal(manager.getRunStatus(runId)?.callback_sent, true);
    assert.equal(manager.isReadyForCallback(runId), false);
  });
});
