/** Key used to keep the requested workspace action across the sign-in page. */
export const INTENDED_ACTION_KEY = 'quarks.auth.intended';

export const DEFAULT_AFTER_SIGN_IN = '/editor';

/** Builds the in-app sign-in link for a protected destination. */
export function signInHref(next: string): string {
  return `/signin?next=${encodeURIComponent(next)}`;
}

/** Accepts only same-site absolute paths, so the redirect cannot leave the app. */
export function readNextPath(raw: string | null | undefined): string {
  if (!raw) return DEFAULT_AFTER_SIGN_IN;
  let candidate = raw.trim();
  try {
    candidate = decodeURIComponent(candidate);
  } catch {
    /* keep the raw value and validate it below */
  }
  if (!candidate.startsWith('/') || candidate.startsWith('//') || candidate.includes('\\')) {
    return DEFAULT_AFTER_SIGN_IN;
  }
  return candidate;
}

export function rememberIntendedAction(href: string): void {
  try {
    window.sessionStorage.setItem(INTENDED_ACTION_KEY, readNextPath(href));
  } catch {
    /* session storage is optional */
  }
}

export function consumeIntendedAction(fallback: string = DEFAULT_AFTER_SIGN_IN): string {
  try {
    const stored = window.sessionStorage.getItem(INTENDED_ACTION_KEY);
    window.sessionStorage.removeItem(INTENDED_ACTION_KEY);
    return stored ? readNextPath(stored) : fallback;
  } catch {
    return fallback;
  }
}
