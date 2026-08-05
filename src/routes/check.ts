import type { FastifyPluginAsync } from "fastify";
import type { CheckRequest, CheckResponse } from "../domain/types.js";

const checkBodySchema = {
  type: "object",
  required: ["token"],
  additionalProperties: false,
  properties: {
    token: { type: "string", minLength: 1 },
  },
} as const;

export const checkRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post<{ Body: CheckRequest; Reply: CheckResponse }>(
    "/check",
    {
      schema: {
        body: checkBodySchema,
      },
    },
    async (request) => {
      return { token: request.body.token };
    },
  );
};
