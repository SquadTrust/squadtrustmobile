# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Squad API — Three Universal Gotchas

1. **Sandbox key prefix:** The mobile app never holds `SQUAD_SECRET_KEY` — all Squad API calls go through the SquadTrust backend. If you're ever tempted to call Squad directly from the app, stop and route it through the backend instead.
2. **Kobo everywhere:** `POST /softpos/initiate` expects `amount_kobo` (integer). The `AmountKeypad` captures Naira from the merchant and the service layer converts: `amountKobo = Math.round(amountNaira * 100)`. Never pass floats.
3. **Unique `transaction_reference`:** Generated in the app as `` `spos_${uuid.v4()}` `` before calling the backend. The same ref is passed to the Squad Soft POS SDK. Never reuse — generate a new one on each payment attempt.

---

## Stack

React Native 0.73+ · TypeScript · React Navigation · Zustand · react-native-nfc-manager (fallback) · Squad Soft POS SDK (primary, if available) · react-native-qrcode-svg · Reanimated 3

## Project Layout

```
src/
  screens/
    LoginScreen.tsx              — Phone + OTP placeholder
    DashboardScreen.tsx          — Today's sales + trust score (read-only)
    AcceptPaymentScreen.tsx      — Soft POS / NFC payment flow (demo-critical)
    EscrowSalesScreen.tsx        — Pending/completed escrow transactions
    TransactionDetailScreen.tsx
  components/
    AmountKeypad.tsx             — Large touch-friendly Naira keypad
    TapAnimation.tsx             — Animated "tap your phone here" guidance
  services/
    api.ts                       — Backend client (all HTTP calls)
    payment.ts                   — Wraps SDK path OR fallback VA+QR path
  state/
    merchant.ts                  — Zustand store for logged-in merchant
```

## AcceptPaymentScreen State Machine

```
IDLE → AMOUNT_ENTRY → TAP_PROMPT → READING_CARD → PROCESSING → (SUCCESS | FAILED) → RECEIPT
```

- Uses Reanimated 3 for transitions between states
- `TAP_PROMPT`: pulsing NFC ring animation + amount display
- `SUCCESS`: green checkmark + receipt, auto-returns to `IDLE` after 8 seconds
- `RECEIPT`: "Send SMS receipt" (logged only for hackathon) + "Done" button

## Soft POS Mode Toggle

`SOFTPOS_MODE` env variable controls which payment path runs:
- `sdk` — Squad Soft POS SDK (requires physical NFC-enabled Android phone)
- `fallback` — Dynamic VA + QR code via backend (default, always works)

Both paths must remain working. The demo operator sets the flag before the demo; switching between modes must not require a rebuild — use a runtime check in `payment.ts`.

`payment.ts` exports a single `startSoftPosPayment(amountKobo, onProgress)` function that internally routes to the correct path based on `SOFTPOS_MODE`.

## SDK Callbacks

When in SDK mode, forward these to `onProgress` for UI state transitions:
`NFC_READY` → `READING_CARD`, `CARD_DETECTED` → `PROCESSING`, `PROCESSING` → `PROCESSING`, `SUCCESS` → `SUCCESS`, `FAILED` → `FAILED`

## Fallback QR Flow

When `SOFTPOS_MODE=fallback`:
1. `POST /softpos/initiate` → backend creates a Dynamic VA and returns a payment URL
2. Render QR code of the payment URL via `react-native-qrcode-svg`
3. Poll `GET /softpos/status/{ref}` every 3 seconds until status is `success` or `failed`

## Running Locally

```bash
npm install
npx react-native run-android
```

Requires a physical Android device — NFC doesn't work on emulator.

Type check: `npx tsc --noEmit`

## Environment Variables (`.env`)

| Variable | Description |
|----------|-------------|
| `API_BASE_URL` | Backend URL, e.g. `http://192.168.x.x:8000` (LAN IP, not localhost) |
| `SOFTPOS_MODE` | `sdk` or `fallback` (default: `fallback`) |
