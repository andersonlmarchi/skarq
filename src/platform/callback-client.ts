import type { FastifyBaseLogger } from "fastify";
import type { CallbackPayload } from "../domain/types.js";
import type { PlatformCredentials } from "./credentials.js";

export class CallbackError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "CallbackError";
  }
}

export class CallbackClient {
  constructor(
    private readonly credentials: PlatformCredentials,
    private readonly log: FastifyBaseLogger,
  ) {}

  async send(payload: CallbackPayload): Promise<void> {
    const { token } = this.credentials.getCredentials();

    const response = await fetch(`${this.credentials.baseUrl}/callback`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-token": token,
      },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      return;
    }

    const body = await response.text();
    this.log.error({ status: response.status, body, run_id: payload.run_id }, "Falha no callback");
    throw new CallbackError(`Callback rejeitado: ${response.status} ${body}`, response.status);
  }
}
