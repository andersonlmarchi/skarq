import type { ProcessMessage } from "./types.js";

export interface StoredMessage {
  seq: number;
  sku: string;
  receivedAt: Date;
}

export interface RunState {
  runId: string;
  received: Map<number, StoredMessage>;
  duplicateCount: number;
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

  getRun(runId: string): RunState | undefined {
    return this.runs.get(runId);
  }

  private getOrCreateRun(runId: string): RunState {
    const existing = this.runs.get(runId);
    if (existing) {
      return existing;
    }

    const run: RunState = {
      runId,
      received: new Map(),
      duplicateCount: 0,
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
