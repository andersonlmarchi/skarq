import type { FastifyBaseLogger } from "fastify";
import type { RunManager } from "../domain/run-manager.js";
import type { ProcessMessage } from "../domain/types.js";
import type { EnrichClient } from "../platform/enrich-client.js";
import type { CallbackOrchestrator } from "./callback-orchestrator.js";
import type { MessageQueue } from "./message-queue.js";

export class MessageProcessor {
  constructor(
    private readonly queue: MessageQueue,
    private readonly log: FastifyBaseLogger,
    private readonly runManager: RunManager,
    private readonly enrichClient: EnrichClient,
    private readonly callbackOrchestrator: CallbackOrchestrator,
  ) {}

  start(): void {
    void this.run();
  }

  private async run(): Promise<void> {
    while (true) {
      const message = await this.queue.dequeue();

      try {
        await this.handleMessage(message);
      } catch (error) {
        this.log.error({ err: error, ...message }, "Falha ao processar mensagem");
      }
    }
  }

  private async handleMessage(message: ProcessMessage): Promise<void> {
    const { run_id, seq, sku } = message;

    if (this.runManager.isProcessed(run_id, seq)) {
      this.log.debug({ run_id, seq }, "Mensagem ja processada");
      return;
    }

    const enriched = await this.enrichClient.enrich(sku);

    this.runManager.markProcessed(run_id, {
      seq,
      sku: enriched.sku,
      price: enriched.price,
      stock: enriched.stock,
    });

    this.log.info(
      { run_id, seq, sku: enriched.sku, price: enriched.price, stock: enriched.stock },
      "SKU enriquecido",
    );

    await this.callbackOrchestrator.trySend(run_id);
  }
}
