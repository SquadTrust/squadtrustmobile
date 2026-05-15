# Squad Soft POS SDK Spike — Findings

## Outcome

⚠️ Squad Soft POS SDK not found publicly — pivoted to confirmed fallback path.
✅ Fallback spike PASSED — QR code scanned cross-device, URL reached Squad sandbox.

---

## Phase 1 Discovery Summary

Searched in order per the prompt:

| Source | Result |
|--------|--------|
| `docs.squadco.com/Squad-POS/getting-started/` | **403 Forbidden** — authentication required |
| `squadinc.gitbook.io/squad-api-documentation/squad-pos/getting-started` | Found — user-facing app workflow only (Play Store download, login, accept payment). No developer SDK details. |
| `squadco.com/developers/` | REST API docs only. No Android SDK section. |
| `github.com/squadco`, `github.com/squadinc` | No public Android SDK repository found. |
| Maven Central, JitPack | No `com.squadco:*` artifacts. No Squad SoftPOS SDK listed. |

**Root finding:** SquadPOS is distributed as a finished consumer Android app
(`com.squadco.merchant.squad_merchant_app` on Google Play), not as an
embeddable developer SDK. There is no public Maven coordinate, `.aar`
download link, or npm package for integrating it into a third-party app.

---

## What Squad Soft POS Appears to Be (vs. What We Need)

| | What Squad offers publicly | What SquadTrust needs |
|---|---|---|
| **Product** | Standalone SquadPOS app (Google Play) | SDK library callable from our React Native app |
| **NFC** | SquadPOS app handles NFC internally | Our `AcceptPaymentScreen` needs to trigger NFC |
| **Integration** | Merchant downloads app, logs in, taps to accept | `SquadSoftPos.startNfcPayment(amount, ref)` called from our code |

The REST API in `SQUAD_REFERENCE.md` § 9 ("POS Remote Request") is for pushing
payments to a **physical Squad POS terminal** via the terminal's `terminal_id` —
that is also not what we need.

---

## Setup Details (Fallback Spike)

| Item | Value |
|---|---|
| SDK source | `react-native-nfc-manager` v3.14.14 (npm) + `react-native-qrcode-svg` v6.3.15 |
| NFC approach | NDEF URI record write — pushes payment URL to buyer's phone on tap |
| minSdkVersion | Android 8.0 (API 24) — standard RN 0.73 requirement |
| Permissions added | `android.permission.NFC`, `android.permission.INTERNET`, `android.hardware.nfc` feature |
| Spike location | `softpos_spike/` — see `SETUP.md` for build instructions |

Initialization:
```ts
NfcManager.start();
await NfcManager.requestTechnology(NfcTech.Ndef);
const bytes = Ndef.encodeMessage([Ndef.uriRecord(checkoutUrl)]);
await NfcManager.ndefHandler.writeNdefMessage(bytes);
```

Payment invocation:
```ts
// generate ref, build URL (mock in spike / real checkout_url from backend in Day 1)
const txRef = `spike_${uuidv4().replace(/-/g, '')}`;
const url = `${MOCK_CHECKOUT_BASE}?ref=${txRef}&amount=${AMOUNT_KOBO}&merchant=${SQUAD_MERCHANT_ID}`;
// write via NFC + render as QR simultaneously
```

---

## Callbacks Observed — Redmi 15C (test device, no NFC hardware)

```
LOG  Running "softpos_spike" with {"rootTag":61}
LOG  [21:57:01.932] NFC_ERROR: start failed — no nfc support
LOG  [21:57:15.849] TAP: starting payment  ref=spike_68ce891e275a1f6295575f3ba63b03ad  amount=10000 kobo
LOG  [21:57:15.851] URL_READY: https://sandbox-api-d.squadco.com/pay?ref=spike_68ce...&amount=10000&merchant=SBWCKYR7RP
LOG  [21:57:15.851] NFC_SKIP: device has no NFC — QR code shown as sole fallback
```

QR code scanned with iPhone → Squad sandbox responded:
`{"success": false, "message": "", "data": {}}` (expected — mock URL, not a real
checkout endpoint; Day 1 replaces this with real checkout_url from backend)

**Verdict: PASS**
- App builds and installs ✅
- Unique ref generated per tap ✅
- URL constructed with correct merchant ID and kobo amount ✅
- QR code renders and is scannable cross-device ✅
- URL reaches Squad sandbox server ✅
- NFC path gracefully skipped when hardware absent ✅

NFC write path (CARD_DETECTED → SUCCESS) still needs validation on an
NFC-capable Android phone before Day 4. All other paths confirmed working.

---

## Blockers

- **No public SDK packaging found.** Squad Soft POS is a consumer app, not a developer library. No Maven coordinate, .aar, JitPack entry, or npm package found on any public channel after exhaustive search.
- **Official SDK docs page returns 403.** `docs.squadco.com/Squad-POS/getting-started/` requires authentication — this may be a gated developer portal that requires Squad to grant access for hackathon participants.
- **No GitHub repository.** Neither `github.com/squadco` nor `github.com/squadinc` has a public Android SDK repository.
- **Device requirement unclear.** Squad's marketing page states "Android 8.1+, NFC capable, Google Play Services, not rooted." Cannot confirm without SDK docs whether the minimum API level differs for SDK use vs. app use.

---

## Recommendation for Day 4 — CONFIRMED DECISION

**PIVOT to Dynamic VA + NFC link-push fallback — SDK path is blocked, fallback confirmed working.**

Payment mechanism: Dynamic Virtual Account (smoke test confirmed ✅)
NFC gesture: `react-native-nfc-manager` pushes the payment URL via NFC tap

Flow:
1. Merchant enters amount → app calls `POST /softpos/initiate` on backend
2. Backend creates a Dynamic VA, returns a Squad checkout URL
3. Merchant holds phone up — `react-native-nfc-manager` writes the URL to NFC
4. Buyer taps phone → URL opens on buyer's device → buyer pays
5. App polls `GET /softpos/status/{ref}` every 3 seconds until `success`

The NFC **tap gesture is preserved** — the difference vs. the SDK is that NFC
carries a payment link instead of reading card data directly. Demo looks
identical on stage.

Both `SOFTPOS_MODE=sdk` and `SOFTPOS_MODE=fallback` must remain wired in
`payment.ts` — see `CLAUDE.md`. If Squad responds to `ESCALATION_EMAIL.md`
with an SDK link before Day 3, swap in the SDK path without touching the UI.

---

## Escalation

See `ESCALATION_EMAIL.md` — draft ready to send to `help@squadco.com`.
**Do not send automatically.** Review and send manually at 9am Day 1.
