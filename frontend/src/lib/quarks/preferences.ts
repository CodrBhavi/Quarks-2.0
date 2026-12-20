export interface QuarksPreferences {
  angleUnit: 'deg' | 'rad';
  probView: 'bars' | 'list';
  probSort: 'desc' | 'basis';
  showPhase: boolean;
  showGrid: boolean;
  reduceMotion: boolean;
}

export const PREFS_KEY = 'quarks.preferences.v1';

export const DEFAULT_PREFERENCES: QuarksPreferences = {
  angleUnit: 'deg',
  probView: 'bars',
  probSort: 'desc',
  showPhase: true,
  showGrid: true,
  reduceMotion: false,
};

export function loadPreferences(): QuarksPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<QuarksPreferences>;
    return {
      angleUnit: parsed.angleUnit === 'rad' ? 'rad' : 'deg',
      probView: parsed.probView === 'list' ? 'list' : 'bars',
      probSort: parsed.probSort === 'basis' ? 'basis' : 'desc',
      showPhase: typeof parsed.showPhase === 'boolean' ? parsed.showPhase : true,
      showGrid: typeof parsed.showGrid === 'boolean' ? parsed.showGrid : true,
      reduceMotion: typeof parsed.reduceMotion === 'boolean' ? parsed.reduceMotion : false,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: QuarksPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* optional storage */
  }
}
