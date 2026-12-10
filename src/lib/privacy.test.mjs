import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultPreferences,
  computePersonalizedScore,
  computeViolationDetails,
  getRiskDetails,
  formatScanTimestamp,
} from './privacy.ts';

function makeFacts(overrides = {}) {
  return {
    sellsOrSharesData: { present: false, severity: 'none', evidence: '' },
    tracksLocation: { present: false, severity: 'none', evidence: '' },
    usesDataForAiTraining: { present: false, severity: 'none', evidence: '' },
    readsClipboard: { present: false, severity: 'none', evidence: '' },
    collectsBiometrics: { present: false, severity: 'none', evidence: '' },
    usesAdIdentifiers: { present: false, severity: 'none', evidence: '' },
    syncsContacts: { present: false, severity: 'none', evidence: '' },
    retainsDataIndefinitely: { present: false, severity: 'none', evidence: '' },
    ...overrides,
  };
}

test('computePersonalizedScore falls back cleanly when facts are missing', () => {
  assert.equal(computePersonalizedScore(undefined, defaultPreferences, 72), 72);
});

test('computeViolationDetails includes severity and verified evidence for active preferences', () => {
  const facts = makeFacts({
    sellsOrSharesData: {
      present: true,
      severity: 'high',
      evidence: 'We sell personal data to third-party brokers.',
    },
    readsClipboard: {
      present: true,
      severity: 'medium',
      evidence: 'We inspect clipboard content.',
    },
  });

  const violations = computeViolationDetails(facts, {
    ...defaultPreferences,
    blockDataSharing: true,
    blockClipboardAccess: false,
  });

  assert.equal(violations.length, 1);
  assert.equal(violations[0].factKey, 'sellsOrSharesData');
  assert.equal(violations[0].severity, 'high');
  assert.equal(violations[0].evidence, 'We sell personal data to third-party brokers.');
});

test('getRiskDetails matches ScoreRing thresholds (80 / 50)', () => {
  assert.equal(getRiskDetails(80).label, 'PROTECTED');
  assert.equal(getRiskDetails(79).label, 'MODERATE RISK');
  assert.equal(getRiskDetails(50).label, 'MODERATE RISK');
  assert.equal(getRiskDetails(49).label, 'HIGH RISK');
});

test('formatScanTimestamp formats ISO dates and preserves legacy time strings', () => {
  assert.equal(formatScanTimestamp('03:15 PM'), '03:15 PM');
  const formatted = formatScanTimestamp('2026-12-10T15:30:00.000Z');
  assert.ok(formatted.length > 0);
});

test('reapplies different user preferences to cached facts and ignores severity when present is false', () => {
  const cachedFacts = makeFacts({
    sellsOrSharesData: { present: true, severity: 'high', evidence: 'We sell personal data.' },
    readsClipboard: { present: true, severity: 'medium', evidence: 'We read clipboard.' },
    tracksLocation: { present: false, severity: 'low', evidence: '' },
  });

  const strictPrefs = {
    ...defaultPreferences,
    blockDataSharing: true,
    blockClipboardAccess: true,
    blockLocationTracking: true,
  };
  const relaxedPrefs = {
    ...defaultPreferences,
    blockDataSharing: false,
    blockClipboardAccess: false,
    blockLocationTracking: true,
  };

  const strictScore = computePersonalizedScore(cachedFacts, strictPrefs);
  const relaxedScore = computePersonalizedScore(cachedFacts, relaxedPrefs);

  assert.ok(strictScore < relaxedScore);
  assert.equal(relaxedScore, 100);
  assert.equal(computeViolationDetails(cachedFacts, strictPrefs).length, 2);
  assert.equal(computeViolationDetails(cachedFacts, relaxedPrefs).length, 0);
});
