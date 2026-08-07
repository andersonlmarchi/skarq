import type { FastifyBaseLogger } from "fastify";
import type { EnrichResult } from "../domain/types.js";
import type { PlatformCredentials } from "./credentials.js";
import { Semaphore, sleep } from "../util/semaphore.js";

export class EnrichError extends Error {
  constructor(
    message: string,
    readonly sku: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "EnrichError";
  }
}

export class EnrichClient {
  private readonly semaphore = new Semaphore(3);
  private readonly maxRetries = 5;

  constructor(
    private readonly credentials: PlatformCredentials,
    private readonly log: FastifyBaseLogger,
  ) {}

  async enrich(sku: string): Promise<EnrichResult> {
    return this.semaphore.run(() => this.enrichWithRetry(sku));
  }

  private async enrichWithRetry(sku: string, attempt = 0): Promise<EnrichResult> {
    const { cid, token } = this.credentials.getCredentials();
    const url = `${this.credentials.baseUrl}/enrich/${encodeURIComponent(sku)}`;

    const response = await fetch(url, {
      headers: {
        "x-cid": cid,
        "x-token": token,
      },
    });

    if (response.status === 200) {
      return (await response.json()) as EnrichResult;
    }

    if (response.status === 429) {
      const retryAfterSeconds = Number(response.headers.get("retry-after") ?? "1");
      const delayMs = Number.isFinite(retryAfterSeconds)
        ? retryAfterSeconds * 1000
        : 1000;

      this.log.warn({ sku, delayMs }, "Limite de concorrencia do enrich atingido");
      await sleep(delayMs);
      return this.enrichWithRetry(sku, attempt);
    }

    if (response.status === 500 && attempt < this.maxRetries) {
      const delayMs = Math.min(1000 * 2 ** attempt, 10_000);

      this.log.warn({ sku, attempt, delayMs }, "Falha transitória no enrich");
      await sleep(delayMs);
      return this.enrichWithRetry(sku, attempt + 1);
    }

    if (response.status === 404) {
      throw new EnrichError("SKU invalido", sku, 404);
    }

    if (response.status === 401) {
      throw new EnrichError("Credencial invalida", sku, 401);
    }

    const body = await response.text();
    throw new EnrichError(`Resposta inesperada: ${response.status} ${body}`, sku, response.status);
  }
}
