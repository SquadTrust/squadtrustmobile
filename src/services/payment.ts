import NfcManager, {Ndef, NfcTech} from 'react-native-nfc-manager';
import {DEMO_MODE, SOFTPOS_MODE, SQUAD_MERCHANT_ID} from '../config';
import {softposApi} from './api';

export type PaymentState =
  | 'IDLE'
  | 'AMOUNT_ENTRY'
  | 'TAP_PROMPT'
  | 'READING_CARD'
  | 'PROCESSING'
  | 'SUCCESS'
  | 'FAILED'
  | 'RECEIPT';

export interface ProgressEvent {
  state: PaymentState;
  txRef?: string;
  checkoutUrl?: string;
  amountKobo?: number;
  error?: string;
}

export interface PaymentResult {
  success: boolean;
  txRef?: string;
  amountKobo?: number;
  error?: string;
}

function randomHex(): string {
  return Array.from({length: 32}, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join('');
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function writeNfc(url: string): Promise<void> {
  const supported = await NfcManager.isSupported();
  if (!supported) {return;}

  await NfcManager.requestTechnology(NfcTech.Ndef);
  const bytes = Ndef.encodeMessage([Ndef.uriRecord(url)]);
  await NfcManager.ndefHandler.writeNdefMessage(bytes);
  NfcManager.cancelTechnologyRequest();
}

async function pollStatus(
  txRef: string,
  onProgress: (e: ProgressEvent) => void,
  amountKobo: number,
): Promise<PaymentResult> {
  for (let i = 0; i < 40; i++) {
    await delay(3000);
    try {
      const res = await softposApi.status(txRef);
      if (res.status === 'success') {
        onProgress({state: 'SUCCESS', txRef, amountKobo});
        return {success: true, txRef, amountKobo};
      }
      if (res.status === 'failed') {
        onProgress({state: 'FAILED', txRef, error: `Payment ${res.status}`});
        return {success: false, txRef, error: `Payment ${res.status}`};
      }
    } catch {
      // network blip — keep polling
    }
  }
  onProgress({state: 'FAILED', error: 'Payment timed out after 2 minutes'});
  return {success: false, error: 'timeout'};
}

// ── Mock flow (DEMO_MODE=true) ────────────────────────────────────────────────

async function mockPayment(
  amountKobo: number,
  onProgress: (e: ProgressEvent) => void,
): Promise<PaymentResult> {
  const txRef = `spos_${randomHex()}`;
  const mockUrl = `https://sandbox-api-d.squadco.com/pay?ref=${txRef}&amount=${amountKobo}&merchant=${SQUAD_MERCHANT_ID}`;

  onProgress({state: 'TAP_PROMPT', txRef, checkoutUrl: mockUrl});
  await delay(2500);

  onProgress({state: 'PROCESSING', txRef});
  await delay(1800);

  onProgress({state: 'SUCCESS', txRef, amountKobo});
  return {success: true, txRef, amountKobo};
}

// ── Real fallback flow (DEMO_MODE=false, SOFTPOS_MODE=fallback) ───────────────

async function fallbackPayment(
  amountKobo: number,
  onProgress: (e: ProgressEvent) => void,
  merchantPhone: string,
): Promise<PaymentResult> {
  const txRef = `spos_${randomHex()}`;

  try {
    const {checkout_url} = await softposApi.initiate(amountKobo, txRef, merchantPhone);
    onProgress({state: 'TAP_PROMPT', txRef, checkoutUrl: checkout_url});

    // Write payment URL to NFC in background — errors silently if no NFC
    writeNfc(checkout_url).catch(() => {});

    // Poll backend for buyer payment confirmation
    return await pollStatus(txRef, onProgress, amountKobo);
  } catch (err: any) {
    onProgress({state: 'FAILED', error: err.message ?? 'Payment initiation failed'});
    return {success: false, error: err.message};
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

export async function startSoftPosPayment(
  amountKobo: number,
  onProgress: (e: ProgressEvent) => void,
  merchantPhone: string = '',
): Promise<PaymentResult> {
  if (DEMO_MODE) {
    return mockPayment(amountKobo, onProgress);
  }

  if (!merchantPhone) {
    onProgress({state: 'FAILED', error: 'Merchant phone required for real payments'});
    return {success: false, error: 'No merchant phone'};
  }

  if (SOFTPOS_MODE === 'sdk') {
    // Squad SDK path — placeholder until SDK is available
    onProgress({state: 'FAILED', error: 'SDK not available — set SOFTPOS_MODE=fallback'});
    return {success: false, error: 'SDK not available'};
  }

  return fallbackPayment(amountKobo, onProgress, merchantPhone);
}
