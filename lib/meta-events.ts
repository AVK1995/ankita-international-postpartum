import { CHECKOUT_CONFIG } from '@/lib/checkout-config';
import { sha256Hex, toOrigin } from '@/lib/meta-capi';

/**
 * Meta CAPI event senders — paid international funnel.
 *
 * Two events fire from the server, both under CUSTOM names defined in
 * CHECKOUT_CONFIG.capi — never standard ones:
 *   - `atc_event`  on landing CTA click (POST /api/meta/add-to-cart)
 *   - `chk_start`  on "Proceed to payment" (POST /api/checkout/start),
 *                  right before the redirect to the TeachX payment page
 *
 * The purchase happens on TeachX, outside this site. Purchase tracking
 * must be configured on the TeachX side (their pixel/CAPI settings).
 *
 * H&W CORRECTIVE POSTURE (META_HEALTH_WELLNESS_RESTRICTION_SOP.md)
 * ----------------------------------------------------------------
 * The dataset IS classified under "Health and wellness condition", which
 * blocks/deprioritizes standard events. The standard names this file used
 * to send (AddToCart / CompleteRegistration / QualifiedLead) are gone.
 * Do not reintroduce one "for priors" — that re-opens the restriction.
 *
 * Every other classification surface stays stripped:
 *
 *   - custom_data carries NO descriptive strings. No content_name,
 *     content_ids, content_type, category, lead_type, and no utm_* /
 *     fbclid. An opaque `order_id` is the only field that survives, and
 *     only where we have one. These strings were the loudest signal we
 *     controlled — "Postpartum Recovery Challenge" told Meta's classifier
 *     exactly what the dataset was about.
 *   - event_source_url is reduced to its ORIGIN (toOrigin) so no health-y
 *     path or query string is ever crawled.
 *   - external_id (where sent) is sha256 of the bw_uid browser id —
 *     the same value the browser Pixel sends, so the two channels match.
 */

/**
 * `atc_event` — no PII available at CTA click time (the visitor hasn't
 * typed anything yet), so there is no email to derive external_id from.
 * Only signals we have are fbc/fbp cookies + IP + UA. Expected EMQ: 3–5
 * — a data-availability ceiling, not a bug.
 */
export async function sendAddToCartEvent(params: {
  pixelId: string;
  accessToken: string;
  fbc: string | undefined;
  fbp: string | undefined;
  clientIp: string | undefined;
  clientUserAgent: string | undefined;
  eventSourceUrl: string;
}) {
  // event_id — deterministic per browser so Meta's 48h dedup collapses
  // accidental double-fires from rapid clicks / multi-tab. Falls back to
  // random hex if _fbp cookie is missing (ad-blocker case).
  const eventId = params.fbp
    ? sha256Hex(`${params.fbp}|atc`)
    : `${sha256Hex(`${Date.now()}_${Math.random()}`)}_atc`;

  const userData = {
    ...(params.fbc && { fbc: params.fbc }),
    ...(params.fbp && { fbp: params.fbp }),
    ...(params.clientUserAgent && { client_user_agent: params.clientUserAgent }),
    ...(params.clientIp && { client_ip_address: params.clientIp }),
  };

  // No custom_data at all — nothing descriptive to say about a CTA click,
  // and anything we did say would only feed the classifier.
  const payload = {
    data: [
      {
        event_name: CHECKOUT_CONFIG.capi.addToCartEventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        action_source: 'website',
        event_source_url: toOrigin(params.eventSourceUrl),
        user_data: userData,
      },
    ],
  };

  const res = await fetch(
    `https://graph.facebook.com/v25.0/${params.pixelId}/events?access_token=${params.accessToken}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );

  if (!res.ok) {
    const err = await res.json();
    throw new Error(JSON.stringify(err));
  }
  return res.json();
}

/**
 * `chk_start` — fires when the visitor clicks "Proceed to payment" on
 * /checkout, right before the redirect to the TeachX payment page. Like
 * `atc_event` there is no PII on this site (the contact form lives on
 * TeachX), so user_data is the bw_uid external_id + fbc/fbp/IP/UA.
 *
 * custom_data carries only `value` + `currency` — numbers, not
 * descriptive strings, so no classifier risk — so reporting and
 * value-based optimisation can see which tier was chosen.
 */
export async function sendCheckoutStartEvent(params: {
  pixelId: string;
  accessToken: string;
  eventId: string;
  value: number;
  currency: string;
  externalId: string | undefined;
  fbc: string | undefined;
  fbp: string | undefined;
  clientIp: string | undefined;
  clientUserAgent: string | undefined;
  eventSourceUrl: string;
}) {
  // Same normalisation (trim + lowercase) the browser Pixel applies to
  // bw_uid before hashing, so both channels send the identical hash.
  const uid = params.externalId?.trim().toLowerCase();
  const externalId = uid ? sha256Hex(uid) : undefined;

  const userData = {
    ...(externalId && { external_id: [externalId] }),
    ...(params.fbc && { fbc: params.fbc }),
    ...(params.fbp && { fbp: params.fbp }),
    ...(params.clientUserAgent && { client_user_agent: params.clientUserAgent }),
    ...(params.clientIp && { client_ip_address: params.clientIp }),
  };

  const payload = {
    data: [
      {
        event_name: CHECKOUT_CONFIG.capi.checkoutStartEventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: params.eventId,
        action_source: 'website',
        event_source_url: toOrigin(params.eventSourceUrl),
        user_data: userData,
        custom_data: { value: params.value, currency: params.currency },
      },
    ],
  };

  const res = await fetch(
    `https://graph.facebook.com/v25.0/${params.pixelId}/events?access_token=${params.accessToken}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  );

  if (!res.ok) {
    const err = await res.json();
    throw new Error(JSON.stringify(err));
  }
  return res.json();
}
