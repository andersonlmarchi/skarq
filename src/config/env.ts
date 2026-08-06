import { config } from "dotenv";

config();

export interface PlatformConfig {
  baseUrl: string;
  cid: string;
  token: string;
}

const DEFAULT_PLATFORM_BASE_URL =
  "https://pedmais-bot-interview-1014944555984.us-central1.run.app";

export function getPlatformConfig(): PlatformConfig {
  return {
    baseUrl: process.env.PLATFORM_BASE_URL ?? DEFAULT_PLATFORM_BASE_URL,
    cid: process.env.PLATFORM_CID ?? "",
    token: process.env.PLATFORM_TOKEN ?? "",
  };
}
