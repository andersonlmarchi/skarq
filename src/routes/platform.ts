import type { FastifyPluginAsync } from "fastify";
import { PlatformOrchestratorError } from "../platform/orchestrator.js";
import { PlatformRequestError } from "../platform/platform-clients.js";

const registerBodySchema = {
  type: "object",
  required: ["name"],
  additionalProperties: false,
  properties: {
    name: { type: "string", minLength: 1 },
    webhook: { type: "string", minLength: 1 },
  },
} as const;

export const platformRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post<{ Body: { name: string; webhook?: string } }>(
    "/platform/register",
    {
      schema: {
        body: registerBodySchema,
      },
    },
    async (request, reply) => {
      const webhook = request.body.webhook ?? process.env.WEBHOOK_URL ?? "";

      if (!webhook) {
        return reply.status(400).send({
          error: "webhook_required",
          message: "Informe webhook no body ou configure WEBHOOK_URL no .env",
        });
      }

      try {
        const result = await request.server.platformOrchestrator.register(
          request.body.name,
          webhook,
        );

        request.log.info({ cid: result.cid }, "Webhook registrado na plataforma");

        return result;
      } catch (error) {
        if (error instanceof PlatformRequestError) {
          return reply.status(error.status).send({
            error: "register_failed",
            message: error.message,
          });
        }

        throw error;
      }
    },
  );

  fastify.post("/platform/burst", async (request, reply) => {
    try {
      const result = await request.server.platformOrchestrator.burst();

      request.log.info(
        { run_id: result.run_id, total: result.total },
        "Lote solicitado na plataforma",
      );

      return result;
    } catch (error) {
      if (error instanceof PlatformOrchestratorError) {
        return reply.status(400).send({ error: "burst_failed", message: error.message });
      }

      if (error instanceof PlatformRequestError) {
        return reply.status(error.status).send({ error: "burst_failed", message: error.message });
      }

      throw error;
    }
  });
};
