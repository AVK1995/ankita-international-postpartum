import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { CHECKOUT_CONFIG, PLANS, isPlanId } from '@/lib/checkout-config';
import { sendCheckoutStartEvent } from '@/lib/meta-events';
import {
  ATTR_COOKIE,
  readAttrCookie,
  resolveAttribution,
} from '@/lib/attribution';

/**
 * POST /api/checkout/start
 *
 * Called (keepalive fetch) from /checkout when the visitor clicks
 * "Proceed to payment", immediately before the browser is sent to the
 * TeachX payment page for the chosen plan. Payment happens on TeachX, so
 * this is the last moment this site sees the visitor.
 *
 *   1. Validate `planId`; the amount comes from server config, never the
 *      client.
 *   2. Rebuild _fbc from the bw_attr fbclid when the browser cookie is
 *      empty (Pixel blocked / iOS ITP / in-app race).
 *   3. Fire Meta CAPI `chk_start` (value + currency only).
 *
 * Host-gated to NEXT_PUBLIC_PRODUCTION_HOST so localhost / preview clicks
 * never reach Meta.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      planId,
      fbclid: fbclidFromBody,
      eventSourceUrl,
    }: {
      planId?: unknown;
      fbclid?: string;
      eventSourceUrl?: string;
    } = body;

    if (!isPlanId(planId)) {
      return NextResponse.json({ ok: false, error: 'invalid_plan' }, { status: 400 });
    }
    const plan = PLANS[planId];

    const requestHost = (req.headers.get('host') ?? '').toLowerCase().split(':')[0];
    if (!CHECKOUT_CONFIG.capi.productionHosts.includes(requestHost)) {
      console.log(`[chk] skipped — non-production host "${requestHost}"`);
      return NextResponse.json({ ok: true, capi: 'skipped', reason: 'test_mode' });
    }

    const metaPixelId =
      process.env.NEXT_PUBLIC_META_PIXEL_ID ?? process.env.META_PIXEL_ID;
    const metaAccessToken = process.env.META_CAPI_ACCESS_TOKEN;
    if (!metaPixelId || !metaAccessToken) {
      console.error('[chk] skipped — META_PIXEL_ID or META_CAPI_ACCESS_TOKEN missing');
      return NextResponse.json({ ok: true, capi: 'skipped', reason: 'env_missing' });
    }

    const fbcCookie = req.cookies.get('_fbc')?.value;
    const fbp = req.cookies.get('_fbp')?.value;
    const attr = readAttrCookie(req.cookies.get(ATTR_COOKIE)?.value);
    const resolved = resolveAttribution({
      cookieAttr: attr,
      bodyAttr: { fbclid: fbclidFromBody ?? '' },
      referrer: req.headers.get('referer') ?? '',
      landingUrl: attr.landing_url ?? '',
      fbc: fbcCookie ?? '',
    });
    const fbc =
      fbcCookie ||
      (resolved.fbclid ? `fb.1.${resolved.fbclidTs}.${resolved.fbclid}` : undefined);
    const clientIp =
      req.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
      req.headers.get('x-real-ip') ??
      undefined;
    const clientUserAgent = req.headers.get('user-agent') ?? undefined;

    // One id per click — Meta dedups a retried beacon within 48h.
    const eventId = `chk_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;

    try {
      await sendCheckoutStartEvent({
        pixelId: metaPixelId,
        accessToken: metaAccessToken,
        eventId,
        value: plan.total,
        currency: CHECKOUT_CONFIG.currencyCode,
        externalId: req.cookies.get('bw_uid')?.value,
        fbc,
        fbp,
        clientIp,
        clientUserAgent,
        eventSourceUrl:
          eventSourceUrl?.trim() || CHECKOUT_CONFIG.capi.fallbackEventSourceUrl,
      });
      return NextResponse.json({ ok: true, capi: 'sent' });
    } catch (err) {
      console.error(`[chk] ${eventId} Meta CAPI error:`, err);
      return NextResponse.json({ ok: true, capi: 'error' });
    }
  } catch (err) {
    console.error('[chk] fatal:', err);
    return NextResponse.json({ ok: false, error: 'internal_error' }, { status: 500 });
  }
}
