// Update API_BASE_URL with your machine's LAN IP before testing with backend.
// Run `ipconfig` (Windows) to find it. Use LAN IP, not localhost.
// export const API_BASE_URL = 'http://172.20.10.2:8000';
export const API_BASE_URL = 'https://squadtrust.up.railway.app';

// SOFTPOS_MODE: 'fallback' = Dynamic VA + QR + NFC link-push (default, always works)
//               'sdk'      = Squad Soft POS SDK (requires physical NFC phone + SDK access)
export const SOFTPOS_MODE: 'sdk' | 'fallback' = 'fallback';

// DEMO_MODE: true = mock payment success without a backend (for local dev and demo day)
//            false = real backend calls via API_BASE_URL
export const DEMO_MODE = false;

export const SQUAD_MERCHANT_ID = 'SBWCKYR7RP';
