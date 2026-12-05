# BodyWorx — Paid international postpartum funnel (TeachX checkout)

Sibling project to `ankita-postpartum` (₹497 paid India funnel). This repo hosts
the international version. Same landing-page structure and tracking stack.
**No payment provider in this repo**: /checkout is a plan selector (challenge
+ two optional order bumps) that redirects to one of four TeachX hosted
payment pages (`PLANS` in [lib/checkout-config.ts](lib/checkout-config.ts)).
TeachX pages cannot be prefilled, so this site collects no name/email/phone.

## Stack

- Next.js 14.2 (App Router) · React 18 · TypeScript 5
- Tailwind 3 · Framer Motion · Phosphor Icons · Plus Jakarta / Poppins / Fraunces
- CRM: none on this site. Contacts + purchases live in TeachX (no webhook here —
  nothing useful can be sent after payment, and no form fields are collected).
- Tracking: Meta Pixel (browser `PageView` + Manual Advanced Matching) + Meta CAPI
  (custom names only: `atc_event`, `chk_start`) + GA4 + Clarity —
  everything host-gated to `NEXT_PUBLIC_PRODUCTION_HOST`
- Attribution: edge-middleware `bw_attr` cookie (L1–L6 per playbook), server
  routes read cookie first, body supplement, referrer + `_fbc` fallback

## Routes

| Route | File | Notes |
|---|---|---|
| `/` | [app/page.tsx](app/page.tsx) + `_landing/*` | Landing (identical to paid funnel minus pricing) |
| `/checkout` | [app/checkout/page.tsx](app/checkout/page.tsx) | Plan selector (challenge + recordings / 1:1 call bumps) → TeachX payment page, forwarding utm_* + fbclid |
| `/thank-you`, `/thank-you-recording`, `/thank-you-call`, `/thank-you-recording-call` | [components/ThankYouPage.tsx](components/ThankYouPage.tsx) | One per plan (`THANK_YOU_PATHS`); set each as the matching TeachX page's post-payment redirect. Highlighted mandatory-step boxes (community → recordings group → call booking) + order recap + stacked mobile sticky bar |
| `/privacy-policy` | | Legal |
| `/terms-and-conditions` | | Legal (refund terms still TODO from client) |
| `POST /api/checkout/start` | [app/api/checkout/start/route.ts](app/api/checkout/start/route.ts) | Meta CAPI `chk_start` (value) |
| `POST /api/meta/add-to-cart` | | Meta CAPI `atc_event` on landing CTA click |

## Env vars (all in `.env.local`)

See [`.env.local.example`](.env.local.example) for the full list.

- `NEXT_PUBLIC_PRODUCTION_HOST` — bare hostname; drives host gate + `metadataBase` + CAPI fallback URL
- `NEXT_PUBLIC_CHALLENGE_DATE_IST` (`YYYY-MM-DD`) / `NEXT_PUBLIC_CHALLENGE_TIMES_IST` (`10 AM, 4 PM, 7 PM`) — batch schedule entered in **IST**, shown everywhere in **GST** (Asia/Dubai, IST − 1h30) via [lib/locale-convert.ts](lib/locale-convert.ts). Unparsable values log an error and fall back to defaults
- `NEXT_PUBLIC_PAYMENT_URL_CHALLENGE` / `_CHALLENGE_RECORDINGS` / `_CHALLENGE_CALL` / `_BUNDLE` — the four TeachX payment pages /checkout redirects to (blank = current pages, hard-coded as fallbacks in `PLANS`)
- `NEXT_PUBLIC_WHATSAPP_INVITE_URL` — challenge community group (all thank-you pages)
- `NEXT_PUBLIC_RECORDING_WHATSAPP_URL` — recordings WhatsApp group (recording + bundle thank-you pages)
- `NEXT_PUBLIC_CALL_BOOKING_URL` — private 1:1 call booking link (call + bundle thank-you pages)
- `NEXT_PUBLIC_META_PIXEL_ID` + `META_CAPI_ACCESS_TOKEN` — dedicated free-funnel pixel
- `NEXT_PUBLIC_GA4_MEASUREMENT_ID` / `NEXT_PUBLIC_CLARITY_PROJECT_ID` — optional

- Prices are entered in **INR** and shown everywhere in **AED** (Dubai target): `NEXT_PUBLIC_INR_PER_AED` (fixed rate, not live) + four product prices `NEXT_PUBLIC_PRICE_CHALLENGE_INR` / `_CHALLENGE_RECORDINGS_INR` / `_CHALLENGE_CALL_INR` / `_BUNDLE_INR` (one per TeachX page, = what TeachX charges) + `NEXT_PUBLIC_VALUE_STACK_INR`. Base ticket and add-ons (INR differences) are converted to whole AED; AED totals are their sums so line items always add up. GA4/CAPI `value` is sent in AED with currency `AED`

**No Razorpay env vars.** No coupon logic.

## Fork lineage

Forked from `ankita-postpartum` on 2026-08-29. Structural diff vs paid funnel:

- **Removed**: `razorpay` npm dep, `/api/razorpay/*`, `/api/checkout/free-order`, `lib/coupons.ts`, `PaymentLogos` component, `/refund-policy` page, `Purchase` / `sales` / `InitiateCheckout` CAPI events, all pricing constants (`amountRupeesNumeric`, `listPriceRupees`, `PRICE`, `LIST`, `VALUE_TOTAL`)
- **Renamed**: `/checkout` → `/register`; `handleSubmit` fires `/api/register` directly (no order-create + modal path); `CheckoutIntentListener` now watches `/register` anchors
- **Added**: `/api/register` route, `sendCompleteRegistrationEvent` in `lib/meta-events.ts`, env-driven `NEXT_PUBLIC_PRODUCTION_HOST` + `NEXT_PUBLIC_VALUE_STACK_LABEL`
- **Adapted copy**: hero CTA "Register Free — Save Your Spot", value stack shows `VALUE_STACK_LABEL → FREE`, sticky CTA "100% Free · Starts …"

Kept identically: attribution middleware + `lib/attribution.ts`, MAM cookie, `bw_uid` external_id, `bw_mam` MAM cookie, `bw_fbclid` legacy cookie, Meta Pixel loader + host gate, GA4 helper (retargeted to `add_to_cart` / `complete_registration` / `join_whatsapp`), Pabbly payload shape (adapted: `registration_id` instead of `payment_id`, no amount/currency fields, adds `attribution_source` + `occupation`).

## TeachX switch (2026-12)

- Removed: registration form, `/api/register`, `/api/meta/qualified-lead`, `reg_complete` / `ql_event` CAPI events, occupation question, MAM writes from the form
- Renamed: `/register` → `/checkout` (permanent redirect in next.config.js keeps old links + query string)
- Added: plan selector on /checkout, `/api/checkout/start`, `chk_start` CAPI event, GA4 `begin_checkout` (with value), price env vars, `PLANS` → TeachX URLs
- Landing copy: "Free" CTAs → "Join Now · {START_PRICE}"

## Commands

```bash
npm install
npm run dev          # http://localhost:3000
npm run build
npm run type-check
npm run lint
```
