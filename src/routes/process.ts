import type { FastifyPluginAsync } from "fastify";
import type { ProcessMessage, ProcessResponse } from "../domain/types.js";

const processBodySchema = {
  type: "object",
  required: ["run_id", "seq", "sku"],
  additionalProperties: false,
  properties: {
    run_id: { type: "string", minLength: 1 },
    seq: { type: "integer", minimum: 0 },
    sku: { type: "string", minLength: 1 },
  },
} as const;

export const processRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post<{ Body: ProcessMessage; Reply: ProcessResponse }>(
    "/process",
    {
      schema: {
        body: processBodySchema,
      },
    },
    async (request) => {
      const { run_id, seq, sku } = request.body;
      const { duplicate } = request.server.runManager.registerMessage(request.body);

      if (duplicate) {
        request.log.debug({ run_id, seq }, "Mensagem duplicada ignorada");
      } else {
        request.server.messageQueue.enqueue(request.body);
        request.log.info({ run_id, seq, sku }, "Mensagem enfileirada");
      }

      return { ok: true as const };
    },
  );
};
