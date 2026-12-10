export const PREFS_KEY = '@polai_user_preferences';
export const HISTORY_KEY = '@polai_scan_history';

export const BACKEND_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://polai-backend-wghi.onrender.com';

export type SeverityLevel = 'none' | 'low' | 'medium' | 'high';

export type FactKey =
  | 'sellsOrSharesData'
  | 'tracksLocation'
  | 'usesDataForAiTraining'
  | 'readsClipboard'
  | 'collectsBiometrics'
  | 'usesAdIdentifiers'
  | 'syncsContacts'
  | 'retainsDataIndefinitely';

export interface FactEntry {
  present: boolean;
  severity: SeverityLevel;
  evidence?: string;
}

export type PolicyFacts = Record<FactKey, FactEntry>;

export interface UserPreferences {
  blockDataSharing: boolean;
  blockLocationTracking: boolean;
  blockAiTraining: boolean;
  blockClipboardAccess: boolean;
  blockBiometrics: boolean;
  blockAdIdentifiers: boolean;
  blockContactSync: boolean;
  blockIndefiniteRetention: boolean;
}

export interface AnalysisResult {
  appName: string;
  effectiveDate?: string;
  privacyScore: number;
  summary: string;
  facts?: PolicyFacts;
  violations: string[];
  rawRedFlags: string[];
  sourceUrl?: string;
  textHash?: string;
  analyzedAt?: string;
  source?: 'cache' | 'live';
  scannedAt?: string;
  url?: string;
}

export interface ViolationDetail {
  prefKey: keyof UserPreferences;
  factKey: FactKey;
  label: string;
  message: string;
  severity: SeverityLevel;
  evidence: string;
}

export const defaultPreferences: UserPreferences = {
  blockDataSharing: true,
  blockLocationTracking: true,
  blockAiTraining: true,
  blockClipboardAccess: false,
  blockBiometrics: true,
  blockAdIdentifiers: true,
  blockContactSync: false,
  blockIndefiniteRetention: true,
};

export const PREFERENCE_ITEMS: Array<{
  prefKey: keyof UserPreferences;
  factKey: FactKey;
  toggleLabel: string;
  message: string;
  weight: number;
}> = [
  {
    prefKey: 'blockDataSharing',
    factKey: 'sellsOrSharesData',
    toggleLabel: 'Block Data Sharing & Selling',
    message: 'Shares or sells your data with third parties.',
    weight: 3,
  },
  {
    prefKey: 'blockLocationTracking',
    factKey: 'tracksLocation',
    toggleLabel: 'Block Location Tracking (GPS/IP)',
    message: 'Tracks your approximate or precise location.',
    weight: 2,
  },
  {
    prefKey: 'blockAiTraining',
    factKey: 'usesDataForAiTraining',
    toggleLabel: 'Block AI Model Training on Content',
    message: 'Uses your content to train AI models.',
    weight: 2,
  },
  {
    prefKey: 'blockBiometrics',
    factKey: 'collectsBiometrics',
    toggleLabel: 'Block Biometrics / Facial Scans',
    message: 'Collects biometric identifiers (face, voice, etc).',
    weight: 3,
  },
  {
    prefKey: 'blockAdIdentifiers',
    factKey: 'usesAdIdentifiers',
    toggleLabel: 'Block Targeted Ad Identifiers (IDFA)',
    message: 'Uses ad identifiers (IDFA/AAID) for tracking.',
    weight: 1,
  },
  {
    prefKey: 'blockIndefiniteRetention',
    factKey: 'retainsDataIndefinitely',
    toggleLabel: 'Block Indefinite Data Retention',
    message: 'Retains your data indefinitely.',
    weight: 2,
  },
  {
    prefKey: 'blockClipboardAccess',
    factKey: 'readsClipboard',
    toggleLabel: 'Block Clipboard / Sensor Access',
    message: 'Reads clipboard or device sensor data.',
    weight: 2,
  },
  {
    prefKey: 'blockContactSync',
    factKey: 'syncsContacts',
    toggleLabel: 'Block Contact List Syncing',
    message: 'Syncs or uploads your contact list.',
    weight: 2,
  },
];

const TOTAL_FACT_WEIGHT = PREFERENCE_ITEMS.reduce((sum, item) => sum + item.weight, 0);

const SEVERITY_MULTIPLIERS: Record<SeverityLevel, number> = {
  none: 0,
  low: 0.33,
  medium: 0.66,
  high: 1,
};

export function computePersonalizedScore(
  facts: PolicyFacts | undefined,
  preferences: UserPreferences,
  fallbackScore = 100
): number {
  if (!facts) return fallbackScore;

  let weightedDeduction = 0;
  for (const item of PREFERENCE_ITEMS) {
    if (!preferences[item.prefKey]) continue;
    const entry = facts[item.factKey];
    const severity = entry?.present === false ? 'none' : (entry?.severity ?? 'none');
    const multiplier = SEVERITY_MULTIPLIERS[severity] ?? 0;
    weightedDeduction += item.weight * multiplier;
  }

  const score = 100 * (1 - weightedDeduction / TOTAL_FACT_WEIGHT);
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function computeViolationDetails(
  facts: PolicyFacts | undefined,
  preferences: UserPreferences
): ViolationDetail[] {
  if (!facts) return [];
  const details: ViolationDetail[] = [];

  for (const item of PREFERENCE_ITEMS) {
    if (!preferences[item.prefKey]) continue;
    const entry = facts[item.factKey];
    if (entry?.present) {
      details.push({
        prefKey: item.prefKey,
        factKey: item.factKey,
        label: item.toggleLabel,
        message: item.message,
        severity: entry.severity || 'medium',
        evidence: entry.evidence || '',
      });
    }
  }

  return details;
}

export function getRiskDetails(score: number) {
  const val = Math.min(Math.max(score, 0), 100);
  if (val >= 80) {
    return {
      color: '#4caf50',
      badgeBg: '#2e7d32',
      label: 'PROTECTED',
      bgColor: 'rgba(76, 175, 80, 0.15)',
    };
  }
  if (val >= 50) {
    return {
      color: '#ff9800',
      badgeBg: '#ef6c00',
      label: 'MODERATE RISK',
      bgColor: 'rgba(255, 152, 0, 0.15)',
    };
  }
  return {
    color: '#f44336',
    badgeBg: '#c62828',
    label: 'HIGH RISK',
    bgColor: 'rgba(244, 67, 54, 0.15)',
  };
}

export function formatScanTimestamp(raw?: string): string {
  if (!raw) return '';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
