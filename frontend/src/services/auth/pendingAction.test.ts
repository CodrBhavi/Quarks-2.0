import { describe, expect, it } from 'vitest';
import {
  INTENDED_ACTION_KEY,
  consumeIntendedAction,
  readNextPath,
  rememberIntendedAction,
  signInHref,
} from './pendingAction';

describe('auth continuation helpers', () => {
  it('builds a sign-in link that keeps the requested workspace URL', () => {
    expect(signInHref('/editor?example=bell-pair')).toBe(
      '/signin?next=%2Feditor%3Fexample%3Dbell-pair',
    );
  });

  it('accepts in-app paths and rejects external or protocol-relative paths', () => {
    expect(readNextPath('/editor?new=1')).toBe('/editor?new=1');
    expect(readNextPath(encodeURIComponent('/circuits'))).toBe('/circuits');
    expect(readNextPath('https://example.com')).toBe('/editor');
    expect(readNextPath('//example.com')).toBe('/editor');
    expect(readNextPath('javascript:alert(1)')).toBe('/editor');
    expect(readNextPath('data:text/html,<script>alert(1)</script>')).toBe('/editor');
    expect(readNextPath('/\\example.com')).toBe('/editor');
    expect(readNextPath('%2F%2Fexample.com')).toBe('/editor');
    expect(readNextPath('%2f%5cexample.com')).toBe('/editor');
    expect(readNextPath('https:\\example.com')).toBe('/editor');
    expect(readNextPath(' /editor ')).toBe('/editor');
    expect(readNextPath(null)).toBe('/editor');
  });

  it('remembers an intended action once and consumes it', () => {
    rememberIntendedAction('/editor?example=ghz-3');
    expect(window.sessionStorage.getItem(INTENDED_ACTION_KEY)).toBe('/editor?example=ghz-3');
    expect(consumeIntendedAction()).toBe('/editor?example=ghz-3');
    expect(consumeIntendedAction()).toBe('/editor');
  });
});
