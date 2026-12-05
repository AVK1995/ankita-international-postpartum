/**
 * Paid international funnel config (single source of truth).
 *
 * The funnel targets DUBAI leads: every price is shown in AED and every
 * date/time in Gulf Standard Time (GST, UTC+4). You enter rupees and IST;
 * the site converts. Everything is env-controlled:
 *
 *     NEXT_PUBLIC_PRODUCTION_HOST=intl.example.com     # deploy subdomain
 *
 *   Schedule — entered in IST, shown in GST (GST = IST − 1h30):
 *     NEXT_PUBLIC_CHALLENGE_DATE_IST=2026-12-14        # Day 1, YYYY-MM-DD
 *     NEXT_PUBLIC_CHALLENGE_TIMES_IST=10 AM, 4 PM, 7 PM  # batch start times
 *
 *   Prices — entered in INR (= what each TeachX page charges), shown in AED:
 *     NEXT_PUBLIC_INR_PER_AED=23.5                     # ₹ per 1 AED
 *     NEXT_PUBLIC_PRICE_CHALLENGE_INR=500              # challenge only
 *     NEXT_PUBLIC_PRICE_CHALLENGE_RECORDINGS_INR=1000  # challenge + recordings
 *     NEXT_PUBLIC_PRICE_CHALLENGE_CALL_INR=2000        # challenge + private call
 *     NEXT_PUBLIC_PRICE_BUNDLE_INR=2500                # challenge + both
 *     NEXT_PUBLIC_VALUE_STACK_INR=10000                # struck-through "total value"
 *
 *   Links:
 *     NEXT_PUBLIC_WHATSAPP_INVITE_URL=https://chat.whatsapp.com/...   # challenge community
 *     NEXT_PUBLIC_RECORDING_WHATSAPP_URL=https://chat.whatsapp.com/... # recordings group
 *     NEXT_PUBLIC_CALL_BOOKING_URL=https://calendly.com/...           # 1:1 call booking
 *
 * The base ticket and each add-on (recordings = CHALLENGE_RECORDINGS −
 * CHALLENGE, call = CHALLENGE_CALL − CHALLENGE, in INR) are converted and
 * rounded to whole dirhams; the AED totals are their sums, so the numbers
 * on screen always add up.
 *
 * There is NO payment provider in this repo. Payment is taken on TeachX
 * hosted payment pages — one page per product combination — and the
 * /checkout page simply redirects to the right one. These are DISPLAY
 * prices: the amount actually charged is whatever the TeachX page is
 * configured with (in INR), so keep the INR values in sync with TeachX.
 */

import { formatAed, inrToAed, istScheduleToGst } from '@/lib/locale-convert';

function envNumber(raw: string | undefined, fallback: number): number {
  const n = Number(raw?.trim());
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const PRODUCTION_HOST =
  process.env.NEXT_PUBLIC_PRODUCTION_HOST?.trim() || 'international.bodyworx.in';

// ── Schedule: IST in, GST out ────────────────────────────────────────────
const DEFAULT_DATE_IST = '2026-12-14';
const DEFAULT_TIMES_IST = '10 AM, 4 PM, 7 PM';
const CHALLENGE_DATE_IST = process.env.NEXT_PUBLIC_CHALLENGE_DATE_IST?.trim() || DEFAULT_DATE_IST;
const CHALLENGE_TIMES_IST = process.env.NEXT_PUBLIC_CHALLENGE_TIMES_IST?.trim() || DEFAULT_TIMES_IST;

const SCHEDULE =
  istScheduleToGst(CHALLENGE_DATE_IST, CHALLENGE_TIMES_IST) ??
  (() => {
    // A typo must not take the site down — log loudly and fall back.
    console.error(
      `[config] Could not parse NEXT_PUBLIC_CHALLENGE_DATE_IST="${CHALLENGE_DATE_IST}" / ` +
        `NEXT_PUBLIC_CHALLENGE_TIMES_IST="${CHALLENGE_TIMES_IST}". Expected e.g. ` +
        `2026-12-14 and "10 AM, 4 PM, 7 PM". Falling back to defaults.`,
    );
    return istScheduleToGst(DEFAULT_DATE_IST, DEFAULT_TIMES_IST)!;
  })();

const WHATSAPP_INVITE_URL =
  process.env.NEXT_PUBLIC_WHATSAPP_INVITE_URL?.trim() ||
  'https://chat.whatsapp.com/PLACEHOLDER';
// Add-on fulfilment links, shown only on the matching thank-you pages.
const RECORDING_WHATSAPP_URL =
  process.env.NEXT_PUBLIC_RECORDING_WHATSAPP_URL?.trim() || '#';
const CALL_BOOKING_URL = process.env.NEXT_PUBLIC_CALL_BOOKING_URL?.trim() || '#';

// ── Pricing: INR in, AED out ─────────────────────────────────────────────
const CURRENCY_CODE = 'AED';
// ₹ per 1 AED. Update when the rate moves; every AED figure follows.
const INR_PER_AED = envNumber(process.env.NEXT_PUBLIC_INR_PER_AED, 23.5);
const aed = (inr: number) => inrToAed(inr, INR_PER_AED);

// The four product prices — one per TeachX payment page — in INR…
const INR = {
  challenge: envNumber(process.env.NEXT_PUBLIC_PRICE_CHALLENGE_INR, 500),
  challengeRecordings: envNumber(process.env.NEXT_PUBLIC_PRICE_CHALLENGE_RECORDINGS_INR, 1000),
  challengeCall: envNumber(process.env.NEXT_PUBLIC_PRICE_CHALLENGE_CALL_INR, 2000),
  bundle: envNumber(process.env.NEXT_PUBLIC_PRICE_BUNDLE_INR, 2500),
  valueStack: envNumber(process.env.NEXT_PUBLIC_VALUE_STACK_INR, 10000),
};

// …and in whole AED, which is what the site shows. The PARTS are converted
// (base ticket, each add-on = INR difference, any bundle discount) and the
// totals are built by adding them, so rounding can never produce a total
// that disagrees with its line items (e.g. a phantom "AED 1 discount").
// Add-ons are floored at 0 in case a typo makes a combo cheaper than the
// base ticket.
const PRICE_CHALLENGE = aed(INR.challenge);
const PRICE_RECORDINGS_ADDON = Math.max(0, aed(INR.challengeRecordings - INR.challenge));
const PRICE_CALL_ADDON = Math.max(0, aed(INR.challengeCall - INR.challenge));
const PRICE_CHALLENGE_RECORDINGS = PRICE_CHALLENGE + PRICE_RECORDINGS_ADDON;
const PRICE_CHALLENGE_CALL = PRICE_CHALLENGE + PRICE_CALL_ADDON;
// INR the bundle differs from challenge + both add-ons (negative = discount).
const BUNDLE_DELTA_INR =
  INR.bundle - (INR.challenge + (INR.challengeRecordings - INR.challenge) + (INR.challengeCall - INR.challenge));
const PRICE_BUNDLE = Math.max(
  PRICE_CHALLENGE,
  PRICE_CHALLENGE + PRICE_RECORDINGS_ADDON + PRICE_CALL_ADDON + aed(BUNDLE_DELTA_INR),
);

/** Formats an AED amount for display, e.g. "AED 1,250". */
export function formatPrice(amount: number): string {
  return formatAed(amount);
}

// ── Plans → TeachX payment pages ────────────────────────────────────────
// The challenge is compulsory; the two order bumps are optional. Every
// combination of bumps maps to exactly one TeachX payment page.
// Each URL is env-driven (NEXT_PUBLIC_PAYMENT_URL_*) so a TeachX page can be
// swapped without a code change; the current pages are the fallbacks.
const TEACHX_BASE = 'https://bodyworx.akamai.net.in/payment-page';
const paymentUrl = (raw: string | undefined, fallbackSlug: string) =>
  raw?.trim() || `${TEACHX_BASE}/${fallbackSlug}`;

export type PlanId = 'challenge' | 'challenge_recordings' | 'challenge_call' | 'bundle';

export interface Plan {
  id: PlanId;
  label: string;
  total: number;
  url: string;
}

export const PLANS: Record<PlanId, Plan> = {
  challenge: {
    id: 'challenge',
    label: '5-Day Recovery Challenge',
    total: PRICE_CHALLENGE,
    url: paymentUrl(process.env.NEXT_PUBLIC_PAYMENT_URL_CHALLENGE, '5-day-postpartum-recovery-challenge'),
  },
  challenge_recordings: {
    id: 'challenge_recordings',
    label: 'Challenge + Recordings',
    total: PRICE_CHALLENGE_RECORDINGS,
    url: paymentUrl(process.env.NEXT_PUBLIC_PAYMENT_URL_CHALLENGE_RECORDINGS, 'challenge-recordings-all-5-days'),
  },
  challenge_call: {
    id: 'challenge_call',
    label: 'Challenge + Private 1:1 Call',
    total: PRICE_CHALLENGE_CALL,
    url: paymentUrl(process.env.NEXT_PUBLIC_PAYMENT_URL_CHALLENGE_CALL, 'private-1-1-call-with-dr-ankita'),
  },
  bundle: {
    id: 'bundle',
    label: 'Complete Bundle',
    total: PRICE_BUNDLE,
    url: paymentUrl(process.env.NEXT_PUBLIC_PAYMENT_URL_BUNDLE, 'complete-bundle-challenge-recordings-private-1-1-call'),
  },
};

export function resolvePlan(addRecordings: boolean, addCall: boolean): Plan {
  if (addRecordings && addCall) return PLANS.bundle;
  if (addRecordings) return PLANS.challenge_recordings;
  if (addCall) return PLANS.challenge_call;
  return PLANS.challenge;
}

/** Add-ons included in a plan. */
export function planAddOns(id: PlanId): { recordings: boolean; call: boolean } {
  return {
    recordings: id === 'challenge_recordings' || id === 'bundle',
    call: id === 'challenge_call' || id === 'bundle',
  };
}

// Post-purchase pages — set each as the "redirect after payment" URL of the
// matching TeachX payment page.
export const THANK_YOU_PATHS: Record<PlanId, string> = {
  challenge: '/thank-you',
  challenge_recordings: '/thank-you-recording',
  challenge_call: '/thank-you-call',
  bundle: '/thank-you-recording-call',
};

export function isPlanId(v: unknown): v is PlanId {
  return typeof v === 'string' && v in PLANS;
}

export const CHECKOUT_CONFIG = {
  capi: {
    // ── Meta CAPI event names — CUSTOM, never standard ──────────────────
    // The dataset (Ankita Pixel 3 / 2344458902754627) is classified under
    // Meta's "Health and wellness condition" category, which blocks or
    // deprioritizes STANDARD events. Standard names are therefore banned
    // here: `AddToCart`, `CompleteRegistration` and `QualifiedLead` are
    // gone and must not come back — re-adding one re-triggers the exact
    // restriction these names exist to route around.
    //
    // Per META_HW_POST_FIX_ROADMAP.md the win condition is not the warning
    // disappearing (it won't — classification is content-driven and
    // effectively permanent). It is these custom events continuing to flow
    // so campaigns keep optimizing. Point every ad set at these names.
    //
    // If Meta later scans/deprioritizes these too (Scenario C), make the
    // names more opaque here — `evt_a`, `evt_b`, `evt_c` — and repoint the
    // ad sets. This object is the only place they are defined.
    addToCartEventName: 'atc_event',            // landing CTA click
    // "Proceed to payment" on /checkout, just before the TeachX redirect.
    // The purchase itself happens on TeachX, so this is the deepest event
    // this site can observe.
    checkoutStartEventName: 'chk_start',
    // Host allow-list: env-driven so a new deploy subdomain only needs an
    // env swap (in .env.local + Vercel), no code change. Localhost and
    // *.vercel.app previews are deliberately excluded so test traffic
    // doesn't pollute Meta's pixel data.
    productionHosts: [PRODUCTION_HOST],
    // Used when the client doesn't send eventSourceUrl. Restricted-category
    // accounts require event_source_url on every event or Meta drops them.
    fallbackEventSourceUrl: `https://${PRODUCTION_HOST}/checkout`,
  },

  // Gulf Standard Time (UTC+4) — every date/time on the site is shown here.
  registrationTimezone: 'Asia/Dubai',
  funnelSlug: 'postpartum-challenge-intl-paid',
  utmSessionKey: 'bodyworx_utm',

  // Every displayed price is AED. `prices` are whole dirhams converted
  // from the INR env values at `inrPerAed`; `pricesInr` are the raw inputs
  // (= what TeachX charges) for reference.
  currencySymbol: 'AED',
  currencyCode: CURRENCY_CODE,
  inrPerAed: INR_PER_AED,
  pricesInr: INR,
  prices: {
    challenge: PRICE_CHALLENGE,
    challengeRecordings: PRICE_CHALLENGE_RECORDINGS,
    challengeCall: PRICE_CHALLENGE_CALL,
    recordingsAddon: PRICE_RECORDINGS_ADDON,
    callAddon: PRICE_CALL_ADDON,
    bundle: PRICE_BUNDLE,
  },

  valueStackLabel: formatAed(aed(INR.valueStack)),
  // All GST, converted from the IST env values.
  webinarDate: SCHEDULE.dateLabel,          // "14th December"
  webinarDateLong: SCHEDULE.dateLongLabel,  // "Monday, 14th December 2026"
  webinarTimes: SCHEDULE.timesLabel,        // "8:30 AM, 2:30 PM & 5:30 PM GST"
  // Session start instants (ISO), for emails / reminder scheduling.
  sessionStartsIso: SCHEDULE.sessions.map((d) => d.toISOString()),
  whatsappInviteUrl: WHATSAPP_INVITE_URL,
  recordingWhatsappUrl: RECORDING_WHATSAPP_URL,
  callBookingUrl: CALL_BOOKING_URL,
  productionHost: PRODUCTION_HOST,
};
