import type { FastifyBaseLogger } from "fastify";
import type { RunManager } from "../domain/run-manager.js";
import type { CallbackClient } from "../platform/callback-client.js";
import type { PlatformCredentials } from "../platform/credentials.js";

export class CallbackOrchestrator {
  constructor(
    private readonly runManager: RunManager,
    private readonly callbackClient: CallbackClient,
    private readonly credentials: PlatformCredentials,
    private readonly log: FastifyBaseLogger,
  ) {}

  async trySend(runId: string): Promise<void> {
    const { cid } = this.credentials.getCredentials();
    const payload = this.runManager.tryBuildCallbackPayload(runId, cid);
    if (!payload) {
      return;
    }

    try {
      await this.callbackClient.send(payload);
      this.runManager.confirmCallback(runId);
      this.log.info({ run_id: runId, total: payload.result.length }, "Callback enviado");
    } catch (error) {
      this.runManager.releaseCallback(runId);
      this.log.error({ err: error, run_id: runId }, "Falha ao enviar callback");
    }
  }
}
