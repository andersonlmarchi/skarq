import type { FastifyBaseLogger } from "fastify";
import type { ProcessMessage } from "../domain/types.js";
import type { MessageQueue } from "./message-queue.js";

export class MessageProcessor {
  constructor(
    private readonly queue: MessageQueue,
    private readonly log: FastifyBaseLogger,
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

    this.log.info({ run_id, seq, sku }, "Mensagem em processamento");
  }
}
