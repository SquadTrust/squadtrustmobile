# Escalation Email — Squad Soft POS SDK Access

**DO NOT SEND AUTOMATICALLY. Review and send manually at 9am Day 1.**

Send to: `help@squadco.com`

---

**Subject:** Soft POS Android SDK access for Squad Hackathon 3.0 team

Hi Squad team,

We are a shortlisted team for Squad Hackathon 3.0 building **SquadTrust** for Challenge 02 (Intelligent Economy). Our sandbox smoke test passed against `/transaction/initiate`, `/transaction/verify`, and `/payout/account/lookup`.

We are blocked on accessing the **Soft POS Android SDK** for our hackathon demo. Specifically:

- We need to invoke NFC card-present payments from our own React Native Android app (not the standalone SquadPOS app) — so we need the SDK as an embeddable library, not the Play Store app.
- `docs.squadco.com/Squad-POS/getting-started/` returns **403 Forbidden** — we cannot read the SDK integration documentation.
- We found no public Maven artifact, `.aar` download, or GitHub repository for the Squad Soft POS SDK on Maven Central, JitPack, or GitHub.

Our sandbox merchant ID is: **SBWCKYR7RP**  
Hackathon submission date: **Day 7 of Squad Hackathon 3.0**

Could you confirm:

1. Is the Soft POS Android SDK available for hackathon teams in sandbox?
2. If yes — what is the Maven coordinate or download URL, and what is the documentation link?
3. Are there merchant profiling steps we need to complete in our sandbox account first?
4. What is the minimum Android API level required for the SDK?

We have a working fallback (Dynamic Virtual Accounts + QR code) but Soft POS NFC is central to our pitch. Any guidance before Day 3 would be greatly appreciated so we can decide the demo path.

Thank you,  
SquadTrust Team  
Squad Hackathon 3.0 — Challenge 02

---

*Notes for the sender before sending:*
- *Add today's actual date to the subject or body if needed*
- *Attach or link to your sandbox merchant dashboard screenshot showing the 403 error if that helps*
- *CC teammates if appropriate*
