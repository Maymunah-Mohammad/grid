// First-party marketing funnel tracking, UTM attribution, and plug-and-play ad pixels

export interface MarketingConfig {
  publicSiteUrl: string;
  ga4Id: string;
  clarityId: string;
  tiktokPixelId: string;
  snapPixelId: string;
  metaPixelId: string;
  xPixelId: string;
}

export interface AttributionData {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  gclid?: string;
  ttclid?: string;
  sc_cid?: string;
  fbclid?: string;
  twclid?: string;
  referrer?: string;
  landing_path?: string;
  captured_at?: string;
}

export type FunnelEventName =
  | 'page_view'
  | 'mini_check_interact'
  | 'mini_check_ai_analyze'
  | 'mini_check_complete'
  | 'click_join_cta'
  | 'view_auth'
  | 'sign_up'
  | 'login'
  | 'view_checkout'
  | 'select_plan'
  | 'purchase'
  | 'contact_submit'
  | 'faq_toggle';

const ATTR_STORAGE_KEY = 'mizan_utm_attribution_v1';
const VISITOR_SESSION_KEY = 'mizan_visitor_sid_v1';

let activeConfig: MarketingConfig | null = null;
let initializedScripts = false;

function getVisitorSessionId(): string {
  try {
    const existing = sessionStorage.getItem(VISITOR_SESSION_KEY);
    if (existing) return existing;
    const generated = `vs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(VISITOR_SESSION_KEY, generated);
    return generated;
  } catch {
    return `vs_${Date.now().toString(36)}`;
  }
}

export function captureAttribution(): AttributionData {
  if (typeof window === 'undefined') return {};

  let stored: AttributionData = {};
  try {
    const raw = localStorage.getItem(ATTR_STORAGE_KEY);
    if (raw) stored = JSON.parse(raw) as AttributionData;
  } catch {
    stored = {};
  }

  const params = new URLSearchParams(window.location.search);
  const incoming: AttributionData = {};
  const keys: Array<[string, keyof AttributionData]> = [
    ['utm_source', 'utm_source'],
    ['utm_medium', 'utm_medium'],
    ['utm_campaign', 'utm_campaign'],
    ['utm_content', 'utm_content'],
    ['utm_term', 'utm_term'],
    ['gclid', 'gclid'],
    ['ttclid', 'ttclid'],
    ['ScCid', 'sc_cid'],
    ['fbclid', 'fbclid'],
    ['twclid', 'twclid'],
  ];

  let hasNewCampaignParams = false;
  for (const [paramKey, fieldKey] of keys) {
    const val = params.get(paramKey)?.trim();
    if (val) {
      incoming[fieldKey] = val.slice(0, 140);
      hasNewCampaignParams = true;
    }
  }

  let refHost = '';
  try {
    if (document.referrer) {
      const refUrl = new URL(document.referrer);
      if (refUrl.hostname !== window.location.hostname) {
        refHost = refUrl.hostname.slice(0, 120);
      }
    }
  } catch {
    // ignore malformed referrer
  }

  const merged: AttributionData = hasNewCampaignParams
    ? {
        ...incoming,
        referrer: refHost || stored.referrer || 'direct',
        landing_path: window.location.pathname || '/',
        captured_at: new Date().toISOString(),
      }
    : Object.keys(stored).length > 0
      ? stored
      : {
          referrer: refHost || 'direct',
          landing_path: window.location.pathname || '/',
          captured_at: new Date().toISOString(),
        };

  try {
    localStorage.setItem(ATTR_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage errors
  }

  return merged;
}

export function getAttribution(): AttributionData {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(ATTR_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as AttributionData;
  } catch {
    // ignore
  }
  return captureAttribution();
}

function injectScript(id: string, src: string): void {
  if (document.getElementById(id)) return;
  const script = document.createElement('script');
  script.id = id;
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

function injectInlineScript(id: string, code: string): void {
  if (document.getElementById(id)) return;
  const script = document.createElement('script');
  script.id = id;
  script.textContent = code;
  document.head.appendChild(script);
}

export function initAnalytics(
  config?: MarketingConfig | null,
  options?: { allowSessionReplay?: boolean }
): void {
  if (typeof window === 'undefined') return;
  captureAttribution();
  if (!config) return;
  activeConfig = config;

  if (initializedScripts) return;
  initializedScripts = true;

  const safeId = (val: string) => val.replace(/[^a-zA-Z0-9_-]/g, '');
  const allowSessionReplay = options?.allowSessionReplay !== false;

  // 1. Google Analytics 4
  const ga4 = safeId(config.ga4Id || '');
  if (ga4) {
    injectScript('mizan-ga4-src', `https://www.googletagmanager.com/gtag/js?id=${ga4}`);
    injectInlineScript(
      'mizan-ga4-init',
      `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${ga4}',{send_page_view:true});`
    );
  }

  // 2. Microsoft Clarity (public visitor landing pages only — never on private user project screens)
  const clarity = allowSessionReplay ? safeId(config.clarityId || '') : '';
  if (clarity) {
    injectInlineScript(
      'mizan-clarity-init',
      `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${clarity}");`
    );
  }

  // 3. Meta Pixel
  const meta = safeId(config.metaPixelId || '');
  if (meta) {
    injectInlineScript(
      'mizan-meta-init',
      `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${meta}');fbq('track','PageView');`
    );
  }

  // 4. TikTok Pixel
  const tt = safeId(config.tiktokPixelId || '');
  if (tt) {
    injectInlineScript(
      'mizan-tt-init',
      `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;ttq._t=ttq._t||{};ttq._t[e]=+new Date;ttq._o=ttq._o||{};ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript";o.async=!0;o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load('${tt}');ttq.page();}(window,document,'ttq');`
    );
  }

  // 5. Snapchat Pixel
  const snap = safeId(config.snapPixelId || '');
  if (snap) {
    injectInlineScript(
      'mizan-snap-init',
      `(function(e,t,n){if(e.snaptr)return;var a=e.snaptr=function(){a.handleRequest?a.handleRequest.apply(a,arguments):a.queue.push(arguments)};a.queue=[];var s='script';var r=t.createElement(s);r.async=!0;r.src=n;var u=t.getElementsByTagName(s)[0];u.parentNode.insertBefore(r,u);})(window,document,'https://sc-static.net/scevent.min.js');snaptr('init','${snap}');snaptr('track','PAGE_VIEW');`
    );
  }

  // 6. X (Twitter) Pixel
  const xId = safeId(config.xPixelId || '');
  if (xId) {
    injectInlineScript(
      'mizan-x-init',
      `!function(e,t,n,s,u,a){e.twq||(s=e.twq=function(){s.exe?s.exe.apply(s,arguments):s.queue.push(arguments);},s.version='1.1',s.queue=[],u=t.createElement(n),u.async=!0,u.src='https://static.ads-twitter.com/uwt.js',a=t.getElementsByTagName(n)[0],a.parentNode.insertBefore(u,a))}(window,document,'script');twq('config','${xId}');`
    );
  }
}

type WinWithPixels = Window & {
  gtag?: (...args: unknown[]) => void;
  fbq?: (...args: unknown[]) => void;
  ttq?: { track?: (name: string, params?: Record<string, unknown>) => void };
  snaptr?: (...args: unknown[]) => void;
  twq?: (...args: unknown[]) => void;
};

export function trackEvent(
  eventName: FunnelEventName,
  metadata: Record<string, string | number | boolean | undefined> = {}
): void {
  if (typeof window === 'undefined') return;

  const attribution = getAttribution();
  const payload = {
    event: eventName,
    sessionId: getVisitorSessionId(),
    path: window.location.pathname || '/',
    attribution,
    metadata,
  };

  // 1. First-party server beacon (works immediately with zero external setup)
  try {
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon('/api/analytics/event', blob);
    } else {
      void fetch('/api/analytics/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // never block UX on analytics
  }

  // 2. Mirror to external ad pixels & GA4 if configured
  const w = window as WinWithPixels;
  const value = typeof metadata.value === 'number' ? metadata.value : undefined;
  const currency = typeof metadata.currency === 'string' ? metadata.currency : 'SAR';

  try {
    if (w.gtag && activeConfig?.ga4Id) {
      w.gtag('event', eventName, { ...metadata, ...attribution });
    }
    if (w.fbq && activeConfig?.metaPixelId) {
      if (eventName === 'sign_up') w.fbq('track', 'CompleteRegistration');
      else if (eventName === 'view_checkout') w.fbq('track', 'InitiateCheckout', { value, currency });
      else if (eventName === 'purchase') w.fbq('track', 'Purchase', { value: value ?? 35, currency });
      else if (eventName === 'contact_submit') w.fbq('track', 'Contact');
      else w.fbq('trackCustom', eventName, metadata);
    }
    if (w.ttq?.track && activeConfig?.tiktokPixelId) {
      if (eventName === 'sign_up') w.ttq.track('CompleteRegistration');
      else if (eventName === 'view_checkout') w.ttq.track('InitiateCheckout', { value, currency });
      else if (eventName === 'purchase') w.ttq.track('CompletePayment', { value: value ?? 35, currency });
      else if (eventName === 'contact_submit') w.ttq.track('Contact');
    }
    if (w.snaptr && activeConfig?.snapPixelId) {
      if (eventName === 'sign_up') w.snaptr('track', 'SIGN_UP');
      else if (eventName === 'view_checkout') w.snaptr('track', 'START_CHECKOUT', { price: value, currency });
      else if (eventName === 'purchase') w.snaptr('track', 'PURCHASE', { price: value ?? 35, currency });
    }
    if (w.twq && activeConfig?.xPixelId) {
      w.twq('track', eventName === 'purchase' ? 'Purchase' : 'PageView', metadata);
    }
  } catch {
    // ignore third-party pixel errors
  }
}
