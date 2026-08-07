import Fastify from "fastify";
import { getPlatformConfig } from "./config/env.js";
import { RunManager } from "./domain/run-manager.js";
import { CallbackClient } from "./platform/callback-client.js";
import { PlatformCredentials } from "./platform/credentials.js";
import { EnrichClient } from "./platform/enrich-client.js";
import { PlatformOrchestrator } from "./platform/orchestrator.js";
import { checkRoutes } from "./routes/check.js";
import { platformRoutes } from "./routes/platform.js";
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
  const credentials = new PlatformCredentials(
    platformConfig.baseUrl,
    platformConfig.cid,
    platformConfig.token,
  );
  const enrichClient = new EnrichClient(credentials, app.log);
  const callbackClient = new CallbackClient(credentials, app.log);
  const callbackOrchestrator = new CallbackOrchestrator(
    runManager,
    callbackClient,
    credentials,
    app.log,
  );
  const platformOrchestrator = new PlatformOrchestrator(credentials, runManager, app.log);

  app.decorate("runManager", runManager);
  app.decorate("messageQueue", messageQueue);
  app.decorate("platformOrchestrator", platformOrchestrator);

  if (!credentials.hasCredentials()) {
    app.log.warn(
      "Credenciais da plataforma nao configuradas. Use POST /platform/register ou preencha .env",
    );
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
  await app.register(platformRoutes);

  return app;
}
