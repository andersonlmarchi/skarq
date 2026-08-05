export interface CheckRequest {
  token: string;
}

export interface CheckResponse {
  token: string;
}

export interface ProcessMessage {
  run_id: string;
  seq: number;
  sku: string;
}

export interface ProcessResponse {
  ok: true;
}
