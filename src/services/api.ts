import {API_BASE_URL} from '../config';

async function request<T>(
  method: string,
  path: string,
  body?: object,
  headers?: Record<string, string>,
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {'Content-Type': 'application/json', ...headers},
    body: body ? JSON.stringify(body) : undefined,
  });

  const json = await res.json();

  if (!res.ok) {
    throw new Error(json?.detail ?? json?.message ?? `HTTP ${res.status}`);
  }

  return json as T;
}

export const api = {
  get: <T>(path: string, headers?: Record<string, string>) =>
    request<T>('GET', path, undefined, headers),
  post: <T>(path: string, body: object, headers?: Record<string, string>) =>
    request<T>('POST', path, body, headers),
};

// ── Soft POS endpoints ────────────────────────────────────────────────────────

export interface SoftPosInitiateResponse {
  transaction_ref: string;
  checkout_url: string;
  amount_kobo: number;
  amount_naira: number;
}

export interface SoftPosStatusResponse {
  status: 'pending' | 'success' | 'failed';
  transaction_ref: string;
  amount_kobo: number;
  amount_naira: number;
}

export const softposApi = {
  initiate: (amountKobo: number, txRef: string, merchantPhone: string) =>
    api.post<SoftPosInitiateResponse>(
      '/softpos/initiate',
      {amount_kobo: amountKobo, transaction_ref: txRef},
      {'X-Merchant-Phone': merchantPhone},
    ),
  status: (txRef: string) =>
    api.get<SoftPosStatusResponse>(`/softpos/status/${txRef}`),
};

// ── Escrow endpoints ──────────────────────────────────────────────────────────

export interface EscrowTransaction {
  id: string;
  transaction_ref: string;
  amount_kobo: number;
  amount_naira?: number;
  status: 'pending' | 'funded' | 'ai_verifying' | 'released' | 'refunded' | 'expired' | 'needs_review' | 'disputed';
  product_description?: string;
  delivery_method?: string;
  virtual_account_number?: string | null;
  created_at: string;
  released_at?: string | null;
  // mobile-display helpers (computed locally or from AI verification)
  buyer_email?: string;
  ai_confidence?: number;
}

export interface EscrowListResponse {
  items: EscrowTransaction[];
  total: number;
  page: number;
  per_page: number;
}

export const escrowApi = {
  // GET /escrow — requires X-Merchant-Id header (UUID from backend)
  list: (merchantId: string) =>
    api.get<EscrowListResponse>('/escrow', {'X-Merchant-Id': merchantId}),
  // GET /escrow/{transaction_ref} — public, no auth
  detail: (transactionRef: string) =>
    api.get<EscrowTransaction>(`/escrow/${transactionRef}`),
};

// ── Trust score & loan endpoints ──────────────────────────────────────────────

export interface TrustScoreResponse {
  merchant_id: string;
  total_score: number;
  rank: string;
  loan_eligibility_naira: number;
  components: Record<string, number>;
  explanation: string;
}

export const trustApi = {
  score: (merchantId: string) =>
    api.get<TrustScoreResponse>(`/merchants/${merchantId}/trust-score`),
};
