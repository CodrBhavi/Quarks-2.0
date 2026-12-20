export interface SecurityHeaderOptions {
  supabaseUrl?: string;
  /** Vite's React refresh preamble is inline in development only. */
  allowInlineScripts?: boolean;
}

export function supabaseConnectSources(rawUrl?: string): string[] {
  if (!rawUrl) return [];
  try {
    const url = new URL(rawUrl.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return [];
    const socketProtocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return [url.origin, `${socketProtocol}//${url.host}`];
  } catch {
    return [];
  }
}

export function buildContentSecurityPolicy(options: SecurityHeaderOptions = {}): string {
  const scriptSrc = [
    "'self'",
    ...(options.allowInlineScripts ? ["'unsafe-inline'"] : []),
    "'wasm-unsafe-eval'",
  ].join(' ');
  const connectSrc = ["'self'", ...supabaseConnectSources(options.supabaseUrl)].join(' ');
  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    "worker-src 'self' blob:",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function buildSecurityHeaders(options: SecurityHeaderOptions = {}): Record<string, string> {
  return {
    'Content-Security-Policy': buildContentSecurityPolicy(options),
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
  };
}
