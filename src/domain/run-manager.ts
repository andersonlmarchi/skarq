import type { ProcessedItem, ProcessMessage } from "./types.js";

export interface StoredMessage {
  seq: number;
  sku: string;
  receivedAt: Date;
}

export interface RunState {
  runId: string;
  expectedTotal: number | null;
  received: Map<number, StoredMessage>;
  processed: Map<number, ProcessedItem>;
  duplicateCount: number;
  callbackInFlight: boolean;
  callbackSent: boolean;
}

export interface RegisterMessageResult {
  duplicate: boolean;
  run: RunState;
}

export class RunManager {
  private readonly runs = new Map<string, RunState>();

  registerMessage(message: ProcessMessage): RegisterMessageResult {
    const run = this.getOrCreateRun(message.run_id);

    if (run.received.has(message.seq)) {
      run.duplicateCount += 1;
      return { duplicate: true, run };
    }

    run.received.set(message.seq, {
      seq: message.seq,
      sku: message.sku,
      receivedAt: new Date(),
    });

    return { duplicate: false, run };
  }

  setExpectedTotal(runId: string, total: number): void {
    const run = this.getOrCreateRun(runId);
    run.expectedTotal = total;
  }

  isProcessed(runId: string, seq: number): boolean {
    return this.runs.get(runId)?.processed.has(seq) ?? false;
  }

  markProcessed(runId: string, item: ProcessedItem): void {
    const run = this.runs.get(runId);
    if (!run || run.processed.has(item.seq)) {
      return;
    }

    run.processed.set(item.seq, item);
  }

  isReadyForCallback(runId: string): boolean {
    const run = this.runs.get(runId);
    if (!run || run.callbackSent || run.callbackInFlight || run.expectedTotal == null) {
      return false;
    }

    return (
      run.received.size === run.expectedTotal && run.processed.size === run.expectedTotal
    );
  }

  tryBuildCallbackPayload(runId: string, cid: string) {
    const run = this.runs.get(runId);
    if (!run || !this.isReadyForCallback(runId)) {
      return null;
    }

    run.callbackInFlight = true;

    const result = [...run.processed.values()].sort((a, b) => a.seq - b.seq);

    return {
      cid,
      run_id: runId,
      result,
    };
  }

  releaseCallback(runId: string): void {
    const run = this.runs.get(runId);
    if (!run) {
      return;
    }

    run.callbackInFlight = false;
  }

  confirmCallback(runId: string): void {
    const run = this.runs.get(runId);
    if (!run) {
      return;
    }

    run.callbackInFlight = false;
    run.callbackSent = true;
  }

  getRun(runId: string): RunState | undefined {
    return this.runs.get(runId);
  }

  getRunStatus(runId: string) {
    const run = this.runs.get(runId);
    if (!run) {
      return null;
    }

    return {
      run_id: runId,
      expected_total: run.expectedTotal,
      received: run.received.size,
      processed: run.processed.size,
      duplicate_count: run.duplicateCount,
      callback_sent: run.callbackSent,
    };
  }

  private getOrCreateRun(runId: string): RunState {
    const existing = this.runs.get(runId);
    if (existing) {
      return existing;
    }

    const run: RunState = {
      runId,
      expectedTotal: null,
      received: new Map(),
      processed: new Map(),
      duplicateCount: 0,
      callbackInFlight: false,
      callbackSent: false,
    };

    this.runs.set(runId, run);
    return run;
  }
}

declare module "fastify" {
  interface FastifyInstance {
    runManager: RunManager;
  }
}
