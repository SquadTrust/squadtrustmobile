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
    let errorMessage = `HTTP ${res.status}`;
    
    if (json) {
      if (Array.isArray(json.detail)) {
        errorMessage = json.detail
          .map((err: any) => {
            const field = err.loc ? err.loc[err.loc.length - 1] : "";
            const msg = err.msg || "Invalid value";
            return field ? `${field}: ${msg}` : msg;
          })
          .join(", ");
      } else {
        errorMessage = json.detail || json.message || json.error || errorMessage;
      }
    }
    
    throw new Error(errorMessage);
  }

  return json as T;
}

export const api = {
  get: <T>(path: string, headers?: Record<string, string>) =>
    request<T>('GET', path, undefined, headers),
  post: <T>(path: string, body: object, headers?: Record<string, string>) =>
    request<T>('POST', path, body, headers),
  put: <T>(path: string, body: object, headers?: Record<string, string>) =>
    request<T>('PUT', path, body, headers),
};

export interface MerchantRead {
  id: string;
  business_name: string;
  phone: string;
  email: string;
  trust_score: number;
  created_at: string;
}

export const merchantsApi = {
  login: (phone: string, password: string) =>
    api.post<MerchantRead>('/merchants/login', {phone, password}),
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

export interface SoftPosMerchantRow {
  id: string;
  transaction_ref: string;
  amount_kobo: number;
  amount_naira: number;
  status: 'pending' | 'success' | 'failed';
  created_at: string;
}

export interface SoftPosListResponse {
  items: SoftPosMerchantRow[];
  total: number;
  page: number;
  per_page: number;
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
  list: (merchantId: string, page = 1, perPage = 100, dateFrom?: string) => {
    const params = new URLSearchParams({
      page: String(page),
      per_page: String(perPage),
    });
    if (dateFrom) {params.append('date_from', dateFrom);}
    return api.get<SoftPosListResponse>(`/softpos?${params}`, {'X-Merchant-Id': merchantId});
  },
  register: (merchantId: string) =>
    api.post<{terminal_id: string; merchant_id: string}>(
      '/softpos/register-device',
      {},
      {'X-Merchant-Id': merchantId},
    ),
};

// ── Escrow endpoints ──────────────────────────────────────────────────────────

export interface EscrowTransaction {
  id: string;
  transaction_ref: string;
  amount_kobo: number;
  amount_naira?: number;
  status: 'pending' | 'funded' | 'ai_verifying' | 'released' | 'refunded' | 'refund_pending' | 'expired' | 'needs_review' | 'disputed';
  product_description?: string;
  delivery_method?: string;
  virtual_account_number?: string | null;
  created_at: string;
  released_at?: string | null;
  released_by?: string | null;
  refund_reason?: string | null;
  ai_verdict?: string | null;
  ai_confidence?: number | null;
  ai_reasoning?: string | null;
  // legacy demo field
  buyer_email?: string;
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
  // POST /escrow/{transaction_ref}/confirm-delivery — merchant confirms goods delivered
  confirmDelivery: (transactionRef: string, merchantId: string) =>
    api.post<{status: string; transaction_ref: string; message: string}>(
      `/escrow/${transactionRef}/confirm-delivery`,
      {},
      {'X-Merchant-Id': merchantId},
    ),
};

// ── Chat endpoints ────────────────────────────────────────────────────────────

export interface ChatMessage {
  id: string;
  sender: 'buyer' | 'merchant' | 'system';
  message: string;
  is_voice: boolean;
  sentiment_score: number | null;
  created_at: string;
}

export interface ChatHistoryResponse {
  messages: ChatMessage[];
  total: number;
}

export const chatApi = {
  history: (transactionRef: string) =>
    api.get<ChatHistoryResponse>(`/escrow/${transactionRef}/chat`),
  send: (transactionRef: string, merchantId: string, message: string) =>
    api.post<ChatMessage>(
      `/escrow/${transactionRef}/chat`,
      {sender: 'merchant', message, is_voice: false},
      {'X-Merchant-Id': merchantId},
    ),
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

export interface LoanEligibilityResponse {
  trust_score: number;
  eligible: boolean;
  max_amount_naira: number;
  interest_rate_monthly: number;
  recommended_tenor_days: number;
  explanation: string;
}

export interface LoanApplyResponse {
  loan_id: string;
  status: string;
  amount_naira: number;
  tenor_days: number;
  message: string;
}

export interface LoanRow {
  id: string;
  merchant_id: string;
  amount_naira: number;
  tenor_days: number;
  status: 'approved' | 'disbursed' | 'repaid' | 'defaulted';
  approved_at: string | null;
  disbursed_at: string | null;
  created_at: string;
}

export const loanApi = {
  eligibility: (merchantId: string) =>
    api.get<LoanEligibilityResponse>('/merchants/me/loan-eligibility', {'X-Merchant-Id': merchantId}),
  list: (merchantId: string) =>
    api.get<LoanRow[]>('/merchants/me/loans', {'X-Merchant-Id': merchantId}),
  apply: (merchantId: string, amount_naira: number, tenor_days: number) =>
    api.post<LoanApplyResponse>(
      '/merchants/me/apply-loan',
      {amount_naira, tenor_days},
      {'X-Merchant-Id': merchantId},
    ),
  repay: (merchantId: string, loanId: string) =>
    api.post<{status: string; loan_id: string; message: string}>(
      `/merchants/me/loans/${loanId}/repay`,
      {},
      {'X-Merchant-Id': merchantId},
    ),
};
