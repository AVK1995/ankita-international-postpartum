'use client';

/**
 * /checkout — plan selection for the 5-Day Postpartum Recovery Challenge
 * (paid international funnel).
 *
 * The challenge is compulsory; two optional order bumps (recordings,
 * private 1:1 call) stack on top. Every combination maps to one TeachX
 * hosted payment page (see PLANS in lib/checkout-config.ts):
 *
 *     challenge only          → 5-day-postpartum-recovery-challenge
 *     + recordings            → challenge-recordings-all-5-days
 *     + private call          → private-1-1-call-with-dr-ankita
 *     + recordings + call     → complete-bundle-challenge-recordings-private-1-1-call
 *
 * There is no contact form here: TeachX payment pages cannot be
 * prefilled from the URL, so name/email/phone are collected there once.
 * On "Proceed to payment" we fire GA4 begin_checkout + Meta CAPI
 * `chk_start` (via /api/checkout/start) and redirect, forwarding
 * utm_* + fbclid so TeachX's own attribution capture sees them.
 */

import Link from 'next/link';
import { LazyMotion, domAnimation, m, type Variants } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  CheckCircle,
  Check,
  ArrowLeft,
  ArrowRight,
  CaretDown,
  Clock,
  Sparkle,
  Heart,
  Lightning,
} from '@phosphor-icons/react/dist/ssr';
import {
  CHECKOUT_CONFIG,
  formatPrice,
  resolvePlan,
  type Plan,
} from '@/lib/checkout-config';
import { readUtmCookie, readUtmFromUrl, writeUtmCookie } from '@/lib/utm';
import { trackGa4EventOnce } from '@/lib/ga4';

// ── Palette (isolated) ───────────────────────────────────────────────────────
const C = {
  brand: '#F24C69',
  deep: '#C73A57',
  bright: '#FF6E88',
  blush: '#FCE4EA',
  cream: '#FFF7F9',
  ink: '#1F1014',
  inkSoft: '#4B2A33',
  inkMuted: '#8C6B74',
  line: '#F2D6DD',
  whisper: '#FDF3F5',
  black: '#0A0A0A',
  green: '#16A34A',
};

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
};
const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};

const PRICES = CHECKOUT_CONFIG.prices;
const VALUE_STACK_LABEL = CHECKOUT_CONFIG.valueStackLabel;

// ── Order bumps ──────────────────────────────────────────────────────────────
type BumpId = 'recordings' | 'call';

interface Bump {
  id: BumpId;
  badge: string;
  badgeColor: string;
  title: string;
  shortTitle: string;
  /** Short label for the mobile sticky bar. */
  barTitle: string;
  price: number;
  description: string;
  bullets: string[];
}

const BUMPS: Bump[] = [
  {
    id: 'recordings',
    badge: 'Recommended',
    badgeColor: C.brand,
    title: 'Challenge recordings, all 5 days',
    shortTitle: 'Recordings · all 5 days',
    barTitle: 'Recordings, all 5 days',
    price: PRICES.recordingsAddon,
    description:
      'Attend live, then keep all 5 days for good. Rewatch and redo the exercises whenever you need.',
    bullets: [
      'Full recordings of all 5 live sessions',
      'Lifetime access, no expiry date',
      'Catch up if a feed or nap clashes with a live session',
      'Redo the exercises at your own pace, as many times as you need',
      `Your live seat is still included in the ${formatPrice(PRICES.challenge)}`,
    ],
  },
  {
    id: 'call',
    badge: 'One-on-one',
    badgeColor: C.green,
    title: 'Private 1:1 call with Dr. Ankita',
    shortTitle: 'Private 1:1 call with Dr. Ankita',
    barTitle: '1:1 call with Dr. Ankita',
    price: PRICES.callAddon,
    description:
      'Dr. Ankita takes your call herself. You do the exercises with her, and she tells you what to do next.',
    bullets: [
      'A private one-on-one call, not a group session',
      'Do the recovery exercises live with her',
      'Suggestions based on how your core and pelvic floor respond',
      'Ask your questions directly, with no group and no waiting',
      'Slot booked after registration',
    ],
  },
];

// ── Bonus recap (summary card) ──────────────────────────────────────────────
const BONUSES = [
  'DR Gap Check & Analysis',
  'Core & Pelvic Floor Safety Check',
  'Posture & Back Pain Fix',
  'Tummy-Flattening Food Guide',
  'Personalized Welcome Video',
  'Safe Exercise Starter Guide',
  '20 Mom Secrets Guide',
];

// ── Page ─────────────────────────────────────────────────────────────────────
export default function CheckoutPage() {
  return (
    <LazyMotion features={domAnimation}>
      <main style={{ background: C.cream, color: C.ink }} className="min-h-screen overflow-x-clip font-body">
        <MinimalHeader />
        <CheckoutBody />
        {/* Global footer renders from app/layout.tsx */}
      </main>
    </LazyMotion>
  );
}

// ── Header — pink-gradient backdrop, brand mark on left, Back on right ──────
function MinimalHeader() {
  return (
    <header
      className="relative"
      style={{
        background: `linear-gradient(180deg, ${C.whisper} 0%, ${C.blush} 100%)`,
        borderBottom: `1px solid ${C.line}`,
      }}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-4 md:px-8">
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <span
            aria-hidden="true"
            className="grid h-10 w-10 place-items-center rounded-xl text-white shadow-sm sm:h-11 sm:w-11"
            style={{
              background: `linear-gradient(160deg, ${C.brand}, ${C.deep})`,
              boxShadow: '0 8px 20px -8px rgba(199,58,87,0.45)',
            }}
          >
            <Heart weight="fill" className="h-5 w-5" />
          </span>
          <span
            className="font-heading text-[18px] font-extrabold tracking-[0.06em] sm:text-[20px]"
            style={{ color: C.ink }}
          >
            BODYWORX
          </span>
        </div>

        <Link
          href="/"
          className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold transition-colors hover:opacity-70 sm:text-[14px]"
          style={{ color: C.ink }}
        >
          <ArrowLeft weight="bold" className="h-4 w-4" />
          Back
        </Link>
      </div>
    </header>
  );
}

// ── Body ─────────────────────────────────────────────────────────────────────
function CheckoutBody() {
  return (
    <section className="py-8 md:py-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-5 md:px-8">
        <m.div
          variants={stagger}
          initial="hidden"
          animate="show"
          className="mb-8 text-center sm:mb-10 md:mb-12"
        >
          <m.span
            variants={fadeUp}
            className="inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] sm:gap-2 sm:px-3.5 sm:text-[11px] sm:tracking-[0.18em]"
            style={{ background: C.blush, color: C.deep }}
          >
            <Sparkle weight="fill" className="h-3 w-3 shrink-0" />
            <span className="truncate sm:overflow-visible sm:whitespace-normal">5-Day Postpartum Recovery Challenge</span>
          </m.span>
          <m.h1
            variants={fadeUp}
            className="mt-4 font-heading text-[22px] font-extrabold leading-tight sm:text-[28px] md:text-[36px]"
            style={{ color: C.ink }}
          >
            Choose Your Plan.
          </m.h1>
          <m.p
            variants={fadeUp}
            className="mt-2 text-[13.5px] sm:text-[14.5px]"
            style={{ color: C.inkMuted }}
          >
            One step away from your live recovery reset.
          </m.p>
        </m.div>

        <CheckoutGrid />
      </div>
    </section>
  );
}

function CheckoutGrid() {
  const [selected, setSelected] = useState<Record<BumpId, boolean>>({
    recordings: false,
    call: false,
  });
  const [redirecting, setRedirecting] = useState(false);

  const plan = resolvePlan(selected.recordings, selected.call);

  useEffect(() => {
    const urlUtm = readUtmFromUrl(window.location.search);
    writeUtmCookie(urlUtm);
  }, []);

  // A Back-button return from TeachX can restore this page from the
  // bfcache with `redirecting` still true — reset it so the CTA works.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) setRedirecting(false);
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  function toggle(id: BumpId) {
    setSelected((s) => ({ ...s, [id]: !s[id] }));
  }

  // Desktop sticky order summary. If the card fits in the viewport it pins
  // 24px from the top; if it's taller (bumps added, short laptop screens)
  // it pins by its bottom edge instead, so the Total stays visible while
  // the buyer scrolls the bumps. `top` is ignored below lg (not sticky).
  const summaryRef = useRef<HTMLElement>(null);
  const [summaryTop, setSummaryTop] = useState(24);
  useEffect(() => {
    const el = summaryRef.current;
    if (!el) return;
    const GAP = 24;
    const update = () => setSummaryTop(Math.min(GAP, window.innerHeight - el.offsetHeight - GAP));
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  // Mobile bump bar visibility — visible from first paint, hidden only
  // while the full bump cards are on screen (no point showing both).
  const bumpsRef = useRef<HTMLDivElement>(null);
  const [bumpsInView, setBumpsInView] = useState(false);
  useEffect(() => {
    const el = bumpsRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setBumpsInView(entry.isIntersecting), {
      threshold: 0,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function handleProceed() {
    if (redirecting) return;
    setRedirecting(true);

    const utm = readUtmCookie();
    const fbclidRaw =
      document.cookie.match(/(?:^|;\s*)bw_fbclid=([^;]*)/)?.[1] ?? '';
    const fbclid = fbclidRaw ? decodeURIComponent(fbclidRaw) : '';

    trackGa4EventOnce('begin_checkout', {
      value: plan.total,
      currency: CHECKOUT_CONFIG.currencyCode,
    });

    // keepalive lets the request finish even though we navigate away
    // immediately — the redirect never waits on analytics.
    try {
      void fetch('/api/checkout/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: plan.id,
          fbclid,
          eventSourceUrl: window.location.href,
        }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Analytics must never block the payment redirect.
    }

    window.location.assign(buildPaymentUrl(plan, utm, fbclid));
  }

  return (
    <>
    <MobileBumpBar
      selected={selected}
      onToggle={toggle}
      hidden={bumpsInView}
      total={plan.total}
    />
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_1fr] lg:gap-10">
      {/* LEFT: plan builder (below summary on mobile) */}
      <m.div
        variants={fadeUp}
        initial="hidden"
        animate="show"
        className="order-2 overflow-hidden rounded-3xl p-5 sm:p-6 md:p-8 lg:order-1"
        style={{ background: 'white', border: `1px solid ${C.line}`, boxShadow: '0 30px 80px -40px rgba(199,58,87,0.25)' }}
      >
        <h2 className="font-heading text-[20px] font-extrabold sm:text-[22px]" style={{ color: C.ink }}>
          Your Plan
        </h2>
        <p className="mt-1 text-[13.5px]" style={{ color: C.inkMuted }}>
          The live challenge is included. Add extras if you want them.
        </p>

        {/* Compulsory base ticket */}
        <div
          className="mt-6 flex items-start gap-3.5 rounded-2xl border p-4 sm:p-5"
          style={{ borderColor: C.brand, background: C.whisper }}
        >
          <span
            aria-hidden="true"
            className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md text-white"
            style={{ background: C.brand }}
          >
            <Check weight="bold" className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-3">
              <p className="font-heading text-[16px] font-bold sm:text-[17px]" style={{ color: C.ink }}>
                5-Day Postpartum Recovery Challenge
              </p>
              <span className="shrink-0 font-heading text-[16px] font-bold" style={{ color: C.ink }}>
                {formatPrice(PRICES.challenge)}
              </span>
            </div>
            <p className="mt-1 text-[13px]" style={{ color: C.inkMuted }}>
              Live · Physio-led · Zoom · Starts {CHECKOUT_CONFIG.webinarDate}
            </p>
            <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: C.deep }}>
              Included · plus 7 instant-access bonuses
            </p>
          </div>
        </div>

        {/* Order bumps — observed by the mobile sticky bar, which hides
            while these cards are on screen. */}
        <div ref={bumpsRef} id="order-bumps" className="mt-5 space-y-4">
          {BUMPS.map((b) => (
            <BumpCard key={b.id} bump={b} checked={selected[b.id]} onToggle={() => toggle(b.id)} />
          ))}
        </div>

        <button
          type="button"
          onClick={handleProceed}
          disabled={redirecting}
          aria-busy={redirecting}
          className="group mt-7 inline-flex w-full min-h-[56px] items-center justify-center gap-2 rounded-2xl py-4 font-heading text-[15px] font-bold text-white shadow-lg transition-transform duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 sm:text-[16px]"
          style={{
            background: `linear-gradient(180deg, ${C.brand}, ${C.deep})`,
            boxShadow: '0 18px 40px -14px rgba(199,58,87,0.55)',
          }}
        >
          {redirecting ? (
            <>
              <Spinner /> Taking you to secure payment…
            </>
          ) : (
            <>
              Proceed to Payment · {formatPrice(plan.total)}
              <ArrowRight weight="bold" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </>
          )}
        </button>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[10.5px] sm:text-[11.5px]" style={{ color: C.inkMuted }}>
          <span className="inline-flex items-center gap-1 whitespace-nowrap sm:gap-1.5">
            <Lock weight="fill" className="h-3 w-3 shrink-0" style={{ color: C.brand }} /> Secure checkout
          </span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">SSL encrypted</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">Instant WhatsApp access</span>
        </div>

        <p className="mt-5 text-center text-[12px] leading-relaxed" style={{ color: C.inkMuted }}>
          You&apos;ll enter your name, email and phone on the next page, where payment is taken.
          Your details are used as described in our{' '}
          <Link href="/privacy-policy" className="font-semibold underline" style={{ color: C.brand }}>
            privacy policy
          </Link>
          .
        </p>
      </m.div>

      {/* RIGHT: sticky summary */}
      <m.aside
        variants={fadeUp}
        initial="hidden"
        animate="show"
        aria-label="Order summary"
        ref={summaryRef}
        className="order-1 self-start overflow-hidden rounded-3xl p-4 sm:p-5 md:p-7 lg:order-2 lg:sticky lg:p-7"
        style={{
          background: 'white',
          border: `1px solid ${C.line}`,
          boxShadow: '0 30px 80px -40px rgba(199,58,87,0.25)',
          top: summaryTop,
        }}
      >
        <OrderSummary plan={plan} selected={selected} />
      </m.aside>
    </div>
    </>
  );
}

/**
 * TeachX payment page URL for the chosen plan, carrying utm_* + fbclid.
 * TeachX's storefront reads utm_source…utm_term and fbclid from its own
 * URL, so forwarding them keeps campaign attribution visible on its side.
 */
function buildPaymentUrl(
  plan: Plan,
  utm: ReturnType<typeof readUtmCookie>,
  fbclid: string,
): string {
  const url = new URL(plan.url);
  if (utm.source) url.searchParams.set('utm_source', utm.source);
  if (utm.medium) url.searchParams.set('utm_medium', utm.medium);
  if (utm.campaign) url.searchParams.set('utm_campaign', utm.campaign);
  if (utm.content) url.searchParams.set('utm_content', utm.content);
  if (utm.term) url.searchParams.set('utm_term', utm.term);
  if (utm.id) url.searchParams.set('utm_id', utm.id);
  if (fbclid) url.searchParams.set('fbclid', fbclid);
  return url.toString();
}

// ── Order bump card ──────────────────────────────────────────────────────────
// Attention animations (marching dashed border, glow, badge shine + live
// dot, price pop/sheen, 👉 nudge, checkbox ring) live in globals.css under
// `.bw-bump-*`. They run only while the card is NOT ticked (`bw-bump-idle`)
// and are disabled for prefers-reduced-motion.
function BumpCard({
  bump,
  checked,
  onToggle,
}: {
  bump: Bump;
  checked: boolean;
  onToggle: () => void;
}) {
  const inputId = `bump-${bump.id}`;
  const priceLabel = formatPrice(bump.price);
  return (
    <label
      htmlFor={inputId}
      className={[
        'relative block cursor-pointer rounded-2xl p-4 transition-[background,transform] duration-300 sm:p-5',
        checked ? '' : 'bw-bump-idle',
      ].join(' ')}
      style={{
        background: checked ? '#FFF7E6' : '#FFFCF5',
        boxShadow: checked ? '0 10px 30px -18px rgba(217,119,6,0.6)' : undefined,
      }}
    >
      {/* Dashed border drawn in SVG so the dashes can "march" around the
          rounded corners (CSS dashed borders can't be animated). */}
      <svg
        aria-hidden="true"
        className="bw-bump-border pointer-events-none absolute inset-[1px] h-[calc(100%-2px)] w-[calc(100%-2px)] overflow-visible"
      >
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          rx="15"
          ry="15"
          fill="none"
          strokeWidth="2"
          stroke={checked ? '#D97706' : '#F59E0B'}
        />
      </svg>
      <div className="relative flex items-start gap-3 sm:gap-4">
        <input
          id={inputId}
          type="checkbox"
          checked={checked}
          onChange={onToggle}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="bw-bump-check mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-amber-500 peer-focus-visible:ring-offset-2"
          style={{
            background: checked ? '#F59E0B' : 'white',
            border: `2px solid ${checked ? '#F59E0B' : '#E2A33A'}`,
          }}
        >
          {checked && <Check weight="bold" className="h-4 w-4 text-white" />}
        </span>

        <div className="min-w-0 flex-1">
          <span
            className="bw-bump-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white"
            style={{ background: bump.badgeColor }}
          >
            <span className="bw-bump-badge-dot inline-block h-1.5 w-1.5 rounded-full bg-white" />
            {bump.badge}
          </span>

          <div className="mt-2 flex items-start justify-between gap-3">
            <p className="font-heading text-[15px] font-bold leading-snug sm:text-[16.5px]" style={{ color: C.ink }}>
              {bump.title}
            </p>
            <span className="shrink-0 font-heading text-[15px] font-extrabold sm:text-[16.5px]">
              <span className="bw-bump-price" style={checked ? { color: '#D97706', background: 'none' } : undefined}>
                + {priceLabel}
              </span>
            </span>
          </div>

          <p className="mt-1.5 text-[13px] leading-relaxed sm:text-[13.5px]" style={{ color: C.inkSoft }}>
            {bump.description}
          </p>

          <ul className="mt-3 space-y-1.5">
            {bump.bullets.map((t) => (
              <li key={t} className="flex items-start gap-2 text-[12.5px] leading-snug sm:text-[13px]" style={{ color: C.inkSoft }}>
                <Check weight="bold" className="mt-[2px] h-3.5 w-3.5 shrink-0" style={{ color: C.green }} />
                <span>{t}</span>
              </li>
            ))}
          </ul>

          <p
            className="mt-3 text-[11.5px] font-extrabold uppercase tracking-[0.12em]"
            style={{ color: checked ? C.green : C.deep }}
          >
            {checked ? (
              '✓ Added to your order'
            ) : (
              <>
                <span className="bw-bump-nudge" aria-hidden="true">👉</span> Tap to add for {priceLabel} more
              </>
            )}
          </p>
        </div>
      </div>
    </label>
  );
}

// ── Mobile sticky bump bar (< lg) ───────────────────────────────────────────
// Compact add-on toggles pinned to the bottom of the screen. Shares state
// with the full bump cards, so ticking either updates both. Slides away
// while the full cards are on screen.
function MobileBumpBar({
  selected,
  onToggle,
  hidden,
  total,
}: {
  selected: Record<BumpId, boolean>;
  onToggle: (id: BumpId) => void;
  hidden: boolean;
  total: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // Reserve space at the page bottom so the bar never covers the footer.
  // offsetHeight is 0 on lg+ (display:none), so desktop gets no padding.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => {
      document.body.style.paddingBottom = `${el.offsetHeight}px`;
    };
    apply();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null;
    ro?.observe(el);
    window.addEventListener('resize', apply);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', apply);
      document.body.style.paddingBottom = '';
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden={hidden}
      className={[
        'fixed inset-x-0 bottom-0 z-40 transition-transform duration-300 ease-out lg:hidden',
        hidden ? 'pointer-events-none translate-y-full' : 'translate-y-0',
      ].join(' ')}
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div
        className="border-t px-3 pb-3 pt-2.5 backdrop-blur"
        style={{
          background: 'rgba(255,255,255,0.96)',
          borderColor: C.line,
          boxShadow: '0 -12px 30px -14px rgba(199,58,87,0.35)',
        }}
      >
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em]" style={{ color: C.deep }}>
            ✨ Add to your order
          </p>
          <p className="text-[12px] font-semibold" style={{ color: C.inkSoft }}>
            Total{' '}
            <span className="font-heading text-[14px] font-extrabold" style={{ color: C.brand }}>
              {formatPrice(total)}
            </span>
          </p>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
          {BUMPS.map((b) => {
            const checked = selected[b.id];
            return (
              <button
                key={b.id}
                type="button"
                role="checkbox"
                aria-checked={checked}
                tabIndex={hidden ? -1 : 0}
                onClick={() => onToggle(b.id)}
                className={[
                  'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors',
                  checked ? '' : 'bw-bump-idle',
                ].join(' ')}
                style={{
                  background: checked ? '#FFF7E6' : '#FFFCF5',
                  border: `1.5px dashed ${checked ? '#D97706' : '#F59E0B'}`,
                }}
              >
                <span
                  aria-hidden="true"
                  className="bw-bump-check grid h-6 w-6 shrink-0 place-items-center rounded-md transition-colors"
                  style={{
                    background: checked ? '#F59E0B' : 'white',
                    border: `2px solid ${checked ? '#F59E0B' : '#E2A33A'}`,
                  }}
                >
                  {checked && <Check weight="bold" className="h-3.5 w-3.5 text-white" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-heading text-[13.5px] font-bold leading-tight" style={{ color: C.ink }}>
                    {b.barTitle}
                  </span>
                  <span
                    className="mt-0.5 block text-[10.5px] font-extrabold uppercase tracking-[0.1em]"
                    style={{ color: checked ? C.green : C.deep }}
                  >
                    {checked ? '✓ Added' : 'Tap to add'}
                  </span>
                </span>
                <span className="shrink-0 font-heading text-[14px] font-extrabold">
                  <span
                    className="bw-bump-price"
                    style={checked ? { color: '#D97706', background: 'none' } : undefined}
                  >
                    +{formatPrice(b.price)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── Order summary card ───────────────────────────────────────────────────────
function OrderSummary({
  plan,
  selected,
}: {
  plan: Plan;
  selected: Record<BumpId, boolean>;
}) {
  const [open, setOpen] = useState(false);
  const isBundle = selected.recordings && selected.call;

  const lines: { title: string; sub: string; price: number }[] = [
    {
      title: '5-Day Recovery Challenge',
      sub: 'Live · Physio-led · Zoom',
      price: PRICES.challenge,
    },
    ...BUMPS.filter((b) => selected[b.id]).map((b) => ({
      title: b.shortTitle,
      sub: 'Add-on',
      price: b.price,
    })),
  ];
  const subtotal = lines.reduce((a, l) => a + l.price, 0);
  const adjustment = plan.total - subtotal; // non-zero only if bundle is priced differently

  return (
    <>
      {/* Mobile-only collapsed header */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="order-summary-details"
        className="-mx-1 flex w-[calc(100%+0.5rem)] items-center justify-between gap-3 rounded-2xl px-1 py-1 text-left transition-colors lg:hidden"
      >
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.2em]" style={{ color: C.deep }}>
            Order Summary
          </p>
          <p className="mt-0.5 text-[12.5px]" style={{ color: C.inkMuted }}>
            {plan.label} · {open ? 'Tap to hide' : 'Tap to view'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="font-heading text-[22px] font-extrabold leading-none" style={{ color: C.brand }}>
            {formatPrice(plan.total)}
          </span>
          <CaretDown
            weight="bold"
            aria-hidden="true"
            className={['h-4 w-4 transition-transform', open ? 'rotate-180' : ''].join(' ')}
            style={{ color: C.inkMuted }}
          />
        </div>
      </button>

      <div
        id="order-summary-details"
        className={['mt-3 space-y-4 overflow-hidden lg:mt-0 lg:!block', open ? 'block' : 'hidden'].join(' ')}
      >
        <div className="hidden lg:block">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.2em]" style={{ color: C.deep }}>
            Order Summary
          </p>
          <p className="mt-2 font-heading text-[22px] font-extrabold leading-tight" style={{ color: C.ink }}>
            5-Day Postpartum Recovery Challenge
          </p>
        </div>
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-semibold"
          style={{ background: C.blush, color: C.deep }}
        >
          <Clock weight="fill" className="h-3.5 w-3.5" />
          Starts {CHECKOUT_CONFIG.webinarDate} · {CHECKOUT_CONFIG.webinarTimes}
        </span>

        {/* Line items */}
        <div className="space-y-2.5 rounded-2xl border p-3.5 sm:p-4" style={{ borderColor: C.line, background: C.whisper }}>
          {lines.map((l) => (
            <div key={l.title} className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-heading text-[14px] font-bold" style={{ color: C.ink }}>
                  {l.title}
                </p>
                <p className="text-[11.5px]" style={{ color: C.inkMuted }}>
                  {l.sub}
                </p>
              </div>
              <span className="shrink-0 font-heading text-[14px] font-bold" style={{ color: C.ink }}>
                {formatPrice(l.price)}
              </span>
            </div>
          ))}
          {isBundle && (
            <p className="text-[11.5px] font-semibold" style={{ color: C.green }}>
              Complete Bundle selected
            </p>
          )}
        </div>

        {/* Bonuses */}
        <div>
          <p className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.18em]" style={{ color: C.deep }}>
            Plus 7 instant-access bonuses
          </p>
          <ul className="space-y-1.5">
            {BONUSES.map((t) => (
              <li key={t} className="flex items-start justify-between gap-3 text-[13px]">
                <span className="inline-flex items-center gap-1.5" style={{ color: C.ink }}>
                  <CheckCircle weight="fill" className="h-3.5 w-3.5 shrink-0" style={{ color: C.brand }} />
                  <span>{t}</span>
                </span>
                <span className="shrink-0 text-[11.5px] font-semibold" style={{ color: C.inkMuted }}>
                  included
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Totals */}
        <div className="rounded-2xl border p-3.5 sm:p-4" style={{ borderColor: C.line, background: 'white' }}>
          <div className="flex items-baseline justify-between text-[13px]" style={{ color: C.inkSoft }}>
            <span>Subtotal</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          {adjustment !== 0 && (
            <div
              className="mt-1 flex items-baseline justify-between text-[13px]"
              style={{ color: adjustment < 0 ? C.green : C.inkSoft }}
            >
              <span>{adjustment < 0 ? 'Bundle discount' : 'Bundle adjustment'}</span>
              <span>
                {adjustment < 0 ? '−' : '+'}
                {formatPrice(Math.abs(adjustment))}
              </span>
            </div>
          )}
          <div className="mt-1 flex items-baseline justify-between text-[13px]" style={{ color: C.inkMuted }}>
            <span>Total value</span>
            <span className="line-through">{VALUE_STACK_LABEL}</span>
          </div>
          <div className="mt-3 flex items-baseline justify-between border-t pt-3" style={{ borderColor: C.line }}>
            <span className="font-heading text-[13px] font-bold uppercase tracking-[0.14em]" style={{ color: C.deep }}>
              Total
            </span>
            <span className="font-heading text-[28px] font-extrabold leading-none" style={{ color: C.brand }}>
              {formatPrice(plan.total)}
            </span>
          </div>
        </div>

        {/* Reassurance */}
        <div className="rounded-2xl border p-3.5" style={{ borderColor: C.line, background: C.whisper }}>
          <div className="flex items-center gap-2 text-[12.5px] font-semibold" style={{ color: C.deep }}>
            <ShieldCheck weight="fill" className="h-4 w-4" />
            Secure payment. Zoom link on WhatsApp.
          </div>
          <p className="mt-1 text-[11.5px] leading-relaxed" style={{ color: C.inkMuted }}>
            After payment we&apos;ll share your Zoom link and session reminders inside the private WhatsApp community.
          </p>
          <div className="mt-3 flex items-center gap-1.5 text-[11.5px]" style={{ color: C.deep }}>
            <Lightning weight="fill" className="h-3.5 w-3.5" /> Live &amp; interactive · Ask questions in real-time
          </div>
        </div>
      </div>
    </>
  );
}

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M22 12a10 10 0 0 1-10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
