import {API_BASE_URL} from '../config';

async function request<T>(method: string, path: string, body?: object): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {'Content-Type': 'application/json'},
    body: body ? JSON.stringify(body) : undefined,
  });

  const json = await res.json();

  if (!res.ok) {
    throw new Error(json?.message ?? `HTTP ${res.status}`);
  }

  return json as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: object) => request<T>('POST', path, body),
};

// ── Soft POS endpoints ────────────────────────────────────────────────────────

interface SoftPosInitiateResponse {
  transaction_ref: string;
  checkout_url: string;
  virtual_account_number: string;
}

interface SoftPosStatusResponse {
  status: 'pending' | 'success' | 'failed' | 'expired';
  transaction_ref: string;
  amount_kobo: number;
}

export const softposApi = {
  initiate: (amountKobo: number, txRef: string) =>
    api.post<SoftPosInitiateResponse>('/softpos/initiate', {
      amount_kobo: amountKobo,
      transaction_ref: txRef,
    }),
  status: (txRef: string) =>
    api.get<SoftPosStatusResponse>(`/softpos/status/${txRef}`),
};

// ── Escrow endpoints ──────────────────────────────────────────────────────────

export interface EscrowTransaction {
  id: string;
  transaction_ref: string;
  amount_kobo: number;
  status: 'pending' | 'funded' | 'released' | 'disputed';
  buyer_email: string;
  created_at: string;
  ai_confidence?: number;
}

export const escrowApi = {
  list: () => api.get<EscrowTransaction[]>('/escrow/transactions'),
  detail: (id: string) => api.get<EscrowTransaction>(`/escrow/transactions/${id}`),
};
