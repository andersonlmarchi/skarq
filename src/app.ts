import Fastify from "fastify";
import { checkRoutes } from "./routes/check.js";
import { processRoutes } from "./routes/process.js";

export async function buildApp() {
  const app = Fastify({
    logger: true,
  });

  app.get("/health", async () => {
    return { status: "ok" };
  });

  await app.register(checkRoutes);
  await app.register(processRoutes);

  return app;
}
