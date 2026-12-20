// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildContentSecurityPolicy,
  buildSecurityHeaders,
  supabaseConnectSources,
} from '@/lib/security/headers';

const PROJECT_URL = 'https://cxtyhnjcmbnypaiuwrsq.supabase.co';

describe('browser security headers', () => {
  it('uses a strict production script policy with WASM and no unsafe eval or inline scripts', () => {
    const csp = buildContentSecurityPolicy({ supabaseUrl: PROJECT_URL });
    const directives = Object.fromEntries(
      csp.split('; ').map((directive) => {
        const [name, ...values] = directive.split(' ');
        return [name, values.join(' ')];
      }),
    );
    expect(directives['script-src']).toBe("'self' 'wasm-unsafe-eval'");
    expect(directives['script-src']).not.toContain("'unsafe-eval'");
    expect(directives['script-src']).not.toContain("'unsafe-inline'");
    expect(directives['style-src']).toBe("'self' 'unsafe-inline'");
    expect(directives['object-src']).toBe("'none'");
    expect(directives['base-uri']).toBe("'self'");
    expect(directives['form-action']).toBe("'self'");
    expect(directives['frame-ancestors']).toBe("'none'");
    expect(directives['connect-src']).toContain(PROJECT_URL);
    expect(directives['connect-src']).toContain('wss://cxtyhnjcmbnypaiuwrsq.supabase.co');
  });

  it('adds unsafe-inline only for the development React refresh preamble', () => {
    const dev = buildContentSecurityPolicy({ supabaseUrl: PROJECT_URL, allowInlineScripts: true });
    expect(dev).toContain("script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'");
    expect(buildContentSecurityPolicy({ supabaseUrl: PROJECT_URL })).not.toContain(
      "script-src 'self' 'unsafe-inline'",
    );
  });

  it('accepts only http(s) origins for connect-src', () => {
    expect(supabaseConnectSources('https://example.supabase.co/path?x=1')).toEqual([
      'https://example.supabase.co',
      'wss://example.supabase.co',
    ]);
    expect(supabaseConnectSources('http://127.0.0.1:54321')).toEqual([
      'http://127.0.0.1:54321',
      'ws://127.0.0.1:54321',
    ]);
    expect(supabaseConnectSources('javascript:alert(1)')).toEqual([]);
    expect(supabaseConnectSources('https://evil.test; script-src *')).toEqual([]);
    expect(supabaseConnectSources('not a url')).toEqual([]);
  });

  it('sets clickjacking, sniffing, referrer and feature-policy headers', () => {
    const headers = buildSecurityHeaders({ supabaseUrl: PROJECT_URL });
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Referrer-Policy']).toBe('no-referrer');
    expect(headers['Permissions-Policy']).toContain('camera=()');
    expect(headers['Cross-Origin-Opener-Policy']).toBe('same-origin');
  });

  it('keeps the deployment _headers file aligned with the production policy', () => {
    const file = readFileSync(path.resolve(process.cwd(), 'public/_headers'), 'utf8');
    expect(file).toContain(
      `Content-Security-Policy: ${buildContentSecurityPolicy({ supabaseUrl: PROJECT_URL })}`,
    );
    expect(file).toContain('X-Content-Type-Options: nosniff');
    expect(file).toContain('X-Frame-Options: DENY');
    expect(file).toContain('Referrer-Policy: no-referrer');
    expect(file).toContain('Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  });
});
