import type { ProcessMessage } from "../domain/types.js";

export class MessageQueue {
  private readonly queue: ProcessMessage[] = [];
  private wake: (() => void) | null = null;

  enqueue(message: ProcessMessage): void {
    this.queue.push(message);
    this.wake?.();
    this.wake = null;
  }

  async dequeue(): Promise<ProcessMessage> {
    while (this.queue.length === 0) {
      await new Promise<void>((resolve) => {
        this.wake = resolve;
      });
    }

    const message = this.queue.shift();
    if (!message) {
      return this.dequeue();
    }

    return message;
  }
}

declare module "fastify" {
  interface FastifyInstance {
    messageQueue: MessageQueue;
  }
}
