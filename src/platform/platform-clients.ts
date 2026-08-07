import type { FastifyBaseLogger } from "fastify";
import type { PlatformCredentials } from "./credentials.js";

export class PlatformRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "PlatformRequestError";
  }
}

export class RegisterClient {
  constructor(
    private readonly credentials: PlatformCredentials,
    private readonly log: FastifyBaseLogger,
  ) {}

  async register(name: string, webhook: string): Promise<{ cid: string; token: string }> {
    const response = await fetch(`${this.credentials.baseUrl}/register`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({ name, webhook }),
    });

    if (response.ok) {
      return (await response.json()) as { cid: string; token: string };
    }

    const body = await response.text();
    this.log.error({ status: response.status, body }, "Falha no registro na plataforma");
    throw new PlatformRequestError(`Registro rejeitado: ${response.status} ${body}`, response.status);
  }
}

export class BurstClient {
  constructor(
    private readonly credentials: PlatformCredentials,
    private readonly log: FastifyBaseLogger,
  ) {}

  async requestBurst(): Promise<{ run_id: string; total: number; started_at: string }> {
    const { cid, token } = this.credentials.getCredentials();

    const response = await fetch(`${this.credentials.baseUrl}/burst/${encodeURIComponent(cid)}`, {
      method: "POST",
      headers: {
        "x-token": token,
      },
    });

    if (response.ok) {
      return (await response.json()) as { run_id: string; total: number; started_at: string };
    }

    const body = await response.text();
    this.log.error({ status: response.status, body }, "Falha ao solicitar lote na plataforma");
    throw new PlatformRequestError(`Burst rejeitado: ${response.status} ${body}`, response.status);
  }
}
