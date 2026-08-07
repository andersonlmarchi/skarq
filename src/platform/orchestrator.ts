import type { FastifyBaseLogger } from "fastify";
import type { RunManager } from "../domain/run-manager.js";
import { BurstClient, RegisterClient } from "./platform-clients.js";
import type { PlatformCredentials } from "./credentials.js";

export class PlatformOrchestrator {
  private readonly registerClient: RegisterClient;
  private readonly burstClient: BurstClient;

  constructor(
    private readonly credentials: PlatformCredentials,
    private readonly runManager: RunManager,
    log: FastifyBaseLogger,
  ) {
    this.registerClient = new RegisterClient(credentials, log);
    this.burstClient = new BurstClient(credentials, log);
  }

  async register(name: string, webhook: string): Promise<{ cid: string; token: string }> {
    const result = await this.registerClient.register(name, webhook);
    this.credentials.setCredentials(result.cid, result.token);
    return result;
  }

  async burst(): Promise<{ run_id: string; total: number; started_at: string }> {
    if (!this.credentials.hasCredentials()) {
      throw new PlatformOrchestratorError("Credenciais nao configuradas. Registre o webhook antes.");
    }

    const result = await this.burstClient.requestBurst();
    this.runManager.setExpectedTotal(result.run_id, result.total);
    return result;
  }
}

export class PlatformOrchestratorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlatformOrchestratorError";
  }
}

declare module "fastify" {
  interface FastifyInstance {
    platformOrchestrator: PlatformOrchestrator;
  }
}
