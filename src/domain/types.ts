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

export interface EnrichResult {
  sku: string;
  price: number;
  stock: number;
}

export interface ProcessedItem {
  seq: number;
  sku: string;
  price: number;
  stock: number;
}

export interface CallbackPayload {
  cid: string;
  run_id: string;
  result: ProcessedItem[];
}

export interface RunStatus {
  run_id: string;
  expected_total: number | null;
  received: number;
  processed: number;
  duplicate_count: number;
  callback_sent: boolean;
}
