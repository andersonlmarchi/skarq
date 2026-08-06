import Fastify from "fastify";
import { getPlatformConfig } from "./config/env.js";
import { RunManager } from "./domain/run-manager.js";
import { CallbackClient } from "./platform/callback-client.js";
import { EnrichClient } from "./platform/enrich-client.js";
import { checkRoutes } from "./routes/check.js";
import { processRoutes } from "./routes/process.js";
import { runsRoutes } from "./routes/runs.js";
import { CallbackOrchestrator } from "./worker/callback-orchestrator.js";
import { MessageQueue } from "./worker/message-queue.js";
import { MessageProcessor } from "./worker/processor.js";

export async function buildApp() {
  const app = Fastify({
    logger: true,
  });

  const messageQueue = new MessageQueue();
  const runManager = new RunManager();
  const platformConfig = getPlatformConfig();
  const enrichClient = new EnrichClient(
    platformConfig.baseUrl,
    platformConfig.cid,
    platformConfig.token,
    app.log,
  );
  const callbackClient = new CallbackClient(
    platformConfig.baseUrl,
    platformConfig.token,
    app.log,
  );
  const callbackOrchestrator = new CallbackOrchestrator(
    runManager,
    callbackClient,
    platformConfig.cid,
    app.log,
  );

  app.decorate("runManager", runManager);
  app.decorate("messageQueue", messageQueue);

  if (!platformConfig.cid || !platformConfig.token) {
    app.log.warn("PLATFORM_CID ou PLATFORM_TOKEN nao configurados no .env");
  }

  new MessageProcessor(
    messageQueue,
    app.log,
    runManager,
    enrichClient,
    callbackOrchestrator,
  ).start();

  app.get("/health", async () => {
    return { status: "ok" };
  });

  await app.register(checkRoutes);
  await app.register(processRoutes);
  await app.register(runsRoutes);

  return app;
}
