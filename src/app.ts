import Fastify from "fastify";
import { RunManager } from "./domain/run-manager.js";
import { checkRoutes } from "./routes/check.js";
import { processRoutes } from "./routes/process.js";
import { MessageQueue } from "./worker/message-queue.js";
import { MessageProcessor } from "./worker/processor.js";

export async function buildApp() {
  const app = Fastify({
    logger: true,
  });

  const messageQueue = new MessageQueue();

  app.decorate("runManager", new RunManager());
  app.decorate("messageQueue", messageQueue);

  new MessageProcessor(messageQueue, app.log).start();

  app.get("/health", async () => {
    return { status: "ok" };
  });

  await app.register(checkRoutes);
  await app.register(processRoutes);

  return app;
}
