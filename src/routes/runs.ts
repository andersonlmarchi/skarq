import type { FastifyPluginAsync } from "fastify";

const expectTotalBodySchema = {
  type: "object",
  required: ["total"],
  additionalProperties: false,
  properties: {
    total: { type: "integer", minimum: 1 },
  },
} as const;

export const runsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get<{ Params: { run_id: string } }>(
    "/runs/:run_id/status",
    async (request, reply) => {
      const status = request.server.runManager.getRunStatus(request.params.run_id);

      if (!status) {
        return reply.status(404).send({ error: "run_not_found" });
      }

      return status;
    },
  );

  fastify.post<{ Params: { run_id: string }; Body: { total: number } }>(
    "/runs/:run_id/expect-total",
    {
      schema: {
        body: expectTotalBodySchema,
      },
    },
    async (request) => {
      const { run_id } = request.params;
      const { total } = request.body;

      request.server.runManager.setExpectedTotal(run_id, total);

      request.log.info({ run_id, total }, "Total esperado registrado");

      return { ok: true as const };
    },
  );
};
