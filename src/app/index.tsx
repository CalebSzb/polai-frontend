import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Image,
  Share,
  Keyboard,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { ScoreRing } from '../components/ScoreRing';
import {
  BACKEND_URL,
  PREFS_KEY,
  HISTORY_KEY,
  defaultPreferences,
  UserPreferences,
  AnalysisResult,
  SeverityLevel,
  computePersonalizedScore,
  computeViolationDetails,
  formatScanTimestamp,
} from '../lib/privacy';

interface AppSearchResult {
  id: number | string;
  name: string;
  developer: string;
  icon?: string;
  privacyUrl: string;
}

const ANALYZE_TIMEOUT_MS = 45000;

const SEVERITY_BADGE_COLORS: Record<SeverityLevel, { bg: string; text: string }> = {
  high: { bg: 'rgba(244, 67, 54, 0.2)', text: '#ff6b6b' },
  medium: { bg: 'rgba(255, 152, 0, 0.2)', text: '#ffb74d' },
  low: { bg: 'rgba(76, 175, 80, 0.2)', text: '#81c784' },
  none: { bg: 'rgba(158, 158, 158, 0.2)', text: '#b0b0b0' },
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<AppSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [showDropdown, setShowDropdown] = useState<boolean>(false);

  const [selectedUrl, setSelectedUrl] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [slowNotice, setSlowNotice] = useState<boolean>(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [userPrefs, setUserPrefs] = useState<UserPreferences>(defaultPreferences);

  const isSelectingRef = useRef<boolean>(false);

  useFocusEffect(
    useCallback(() => {
      loadPreferences();
    }, [])
  );

  const loadPreferences = async () => {
    try {
      const stored = await AsyncStorage.getItem(PREFS_KEY);
      if (stored) {
        setUserPrefs({ ...defaultPreferences, ...JSON.parse(stored) });
      }
    } catch (err) {
      console.error('Failed to load preferences', err);
    }
  };

  const saveToHistory = async (newAudit: AnalysisResult) => {
    try {
      const storedHistory = await AsyncStorage.getItem(HISTORY_KEY);
      const existingHistory: AnalysisResult[] = storedHistory ? JSON.parse(storedHistory) : [];

      const filtered = existingHistory.filter(
        (item) => (item.appName || '').toLowerCase() !== (newAudit.appName || '').toLowerCase()
      );
      const updatedHistory = [newAudit, ...filtered].slice(0, 15);

      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updatedHistory));
    } catch (err) {
      console.error('Failed to save scan to history', err);
    }
  };

  useEffect(() => {
    if (isSelectingRef.current) {
      isSelectingRef.current = false;
      return;
    }

    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (isSelectingRef.current) return;

      setIsSearching(true);
      try {
        const response = await fetch(
          `${BACKEND_URL}/api/search?q=${encodeURIComponent(searchQuery.trim())}`,
          { signal: controller.signal }
        );

        if (response.ok) {
          const data = await response.json();
          if (Array.isArray(data) && !isSelectingRef.current) {
            setSearchResults(data);
            setShowDropdown(data.length > 0);
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name !== 'AbortError') {
          console.error('Search error:', err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const clearInput = () => {
    isSelectingRef.current = false;
    setSearchQuery('');
    setSelectedUrl('');
    setSearchResults([]);
    setShowDropdown(false);
    setErrorMsg('');
  };

  const selectApp = (app: AppSearchResult) => {
    Keyboard.dismiss();
    isSelectingRef.current = true;
    setShowDropdown(false);
    setSearchResults([]);
    setSearchQuery(app.name);
    setSelectedUrl(app.privacyUrl);
    analyzePolicy(app.privacyUrl);
  };

  const analyzePolicy = async (targetUrl?: string) => {
    Keyboard.dismiss();
    isSelectingRef.current = true;
    setShowDropdown(false);
    setSearchResults([]);

    const urlToScan = (targetUrl || selectedUrl || searchQuery).trim();
    if (!urlToScan) return;

    setLoading(true);
    setSlowNotice(false);
    setErrorMsg('');
    setResult(null);

    let activePrefs = userPrefs;
    try {
      const stored = await AsyncStorage.getItem(PREFS_KEY);
      if (stored) activePrefs = { ...defaultPreferences, ...JSON.parse(stored) };
    } catch {}

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), ANALYZE_TIMEOUT_MS);
    const slowTimerId = setTimeout(() => setSlowNotice(true), 5000);

    try {
      const response = await fetch(`${BACKEND_URL}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlToScan, preferences: activePrefs }),
        signal: controller.signal,
      });
      const payload = await response.json();

      if (response.ok) {
        const auditWithMeta: AnalysisResult = {
          ...payload.data,
          source: payload.source,
          scannedAt: new Date().toISOString(),
          url: urlToScan,
        };
        setResult(auditWithMeta);
        await saveToHistory(auditWithMeta);
      } else {
        setErrorMsg(payload.error || 'Something went wrong while analyzing.');
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        setErrorMsg('The scan timed out. The server may be waking up or the policy page is unreachable—please try again.');
      } else {
        setErrorMsg('Could not connect to PolAI backend server.');
      }
    } finally {
      clearTimeout(timeoutId);
      clearTimeout(slowTimerId);
      setLoading(false);
      setSlowNotice(false);
    }
  };

  const openOfficialPolicy = async (url: string) => {
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch {
      Alert.alert('Error', 'Could not open the privacy policy link.');
    }
  };

  const liveScore = result
    ? computePersonalizedScore(result.facts, userPrefs, result.privacyScore)
    : 0;
  const violationDetails = result?.facts
    ? computeViolationDetails(result.facts, userPrefs)
    : [];
  const fallbackViolations = !result?.facts && result?.violations ? result.violations : [];
  const violationCount = result?.facts ? violationDetails.length : fallbackViolations.length;

  const handleShare = async () => {
    if (!result) return;

    const lines = result.facts
      ? violationDetails.map((v) => `• ${v.message} (severity: ${v.severity})`)
      : fallbackViolations.map((v) => `• ${v}`);

    const violationsList =
      lines.length > 0 ? `\n\n🚨 Violations:\n${lines.join('\n')}` : '';
    const policyLink = result.sourceUrl ? `\n\nPolicy: ${result.sourceUrl}` : '';

    const shareMessage = `🛡️ PolAI Privacy Audit for ${result.appName}\nScore: ${liveScore}/100\n\nSummary:\n${result.summary}${violationsList}${policyLink}\n\nAudited with PolAI`;

    try {
      await Share.share({
        message: shareMessage,
        title: `PolAI Audit: ${result.appName}`,
      });
    } catch (err) {
      console.error('Sharing failed:', err);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        {
          paddingTop: Math.max(insets.top + 10, 20),
        },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      {/* Brand Header */}
      <View style={styles.topHeader}>
        <Image
          source={require('../../assets/images/logo.png')}
          style={styles.headerLogo}
          resizeMode="contain"
        />
        <View style={styles.headerTitleContainer}>
          <Text style={styles.title}>PolAI</Text>
          <Text style={styles.subtitle}>Automated Privacy Auditor</Text>
        </View>
      </View>

      {/* Search Input & Dropdown */}
      <View style={styles.searchSection}>
        <View style={styles.inputContainer}>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              placeholder="Search app (e.g., Spotify, TikTok) or paste URL..."
              placeholderTextColor="#b0b0b0"
              value={searchQuery}
              onChangeText={(text) => {
                isSelectingRef.current = false;
                setSearchQuery(text);
                setSelectedUrl(text);

                if (text.trim().length < 2) {
                  setShowDropdown(false);
                  setSearchResults([]);
                }
              }}
              onSubmitEditing={() => analyzePolicy()}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchQuery.length > 0 && !loading && (
              <TouchableOpacity
                style={styles.clearButton}
                onPress={clearInput}
                accessibilityLabel="Clear search"
              >
                <Text style={styles.clearButtonText}>×</Text>
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={styles.button}
            onPress={() => analyzePolicy()}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Scan</Text>}
          </TouchableOpacity>
        </View>

        {isSearching && (
          <View style={styles.searchingIndicator}>
            <ActivityIndicator size="small" color="#0066cc" />
            <Text style={{ color: '#b0b0b0', marginLeft: 8, fontSize: 12 }}>
              Searching App Stores...
            </Text>
          </View>
        )}

        {/* Dropdown Box */}
        {showDropdown && searchResults.length > 0 && !loading && (
          <View style={styles.dropdown}>
            {searchResults.map((item) => (
              <TouchableOpacity
                key={String(item.id)}
                style={styles.dropdownItem}
                onPress={() => selectApp(item)}
              >
                {item.icon ? (
                  <Image source={{ uri: item.icon }} style={styles.appIcon} />
                ) : (
                  <View style={[styles.appIcon, styles.appIconFallback]} />
                )}
                <View style={{ flex: 1, justifyContent: 'center' }}>
                  <Text style={styles.appNameText} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={{ color: '#b0b0b0', fontSize: 12 }} numberOfLines={1}>
                    {item.developer}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Scanning loading indicator card */}
      {loading && (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color="#0066cc" />
          <Text style={styles.loadingText}>
            {slowNotice
              ? 'Still working — waking up server or analyzing a long privacy policy...'
              : 'Scraping privacy policy and performing AI analysis...'}
          </Text>
        </View>
      )}

      {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}

      {/* Audit Card Result */}
      {result && !loading && (
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.appName} numberOfLines={2}>
                {result.appName}
              </Text>
              <View style={styles.metaRow}>
                {result.source ? (
                  <View style={styles.sourcePill}>
                    <Text style={styles.sourcePillText}>
                      {result.source === 'cache' ? '⚡ Cached' : '✨ Live Scan'}
                    </Text>
                  </View>
                ) : null}
                {result.scannedAt ? (
                  <Text style={styles.metaText}>{formatScanTimestamp(result.scannedAt)}</Text>
                ) : null}
              </View>
              {result.effectiveDate ? (
                <Text style={styles.effectiveDate}>Policy effective: {result.effectiveDate}</Text>
              ) : null}
              {result.sourceUrl ? (
                <TouchableOpacity
                  onPress={() => openOfficialPolicy(result.sourceUrl!)}
                  style={{ marginTop: 6, alignSelf: 'flex-start' }}
                >
                  <Text style={styles.sourceLinkText}>View Official Policy ↗</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <ScoreRing score={liveScore} size={90} strokeWidth={8} />
          </View>

          <Text style={styles.sectionTitle}>Summary</Text>
          <Text style={styles.bodyText}>{result.summary}</Text>

          {violationCount > 0 && (
            <>
              <Text style={[styles.sectionTitle, { color: '#ef5350' }]}>
                Boundary Violations ({violationCount})
              </Text>
              {result.facts
                ? violationDetails.map((v) => {
                    const badge = SEVERITY_BADGE_COLORS[v.severity] || SEVERITY_BADGE_COLORS.medium;
                    return (
                      <View key={v.factKey} style={styles.violationCard}>
                        <View style={styles.violationTopRow}>
                          <Text style={styles.violationTitle}>• {v.message}</Text>
                          <View style={[styles.severityPill, { backgroundColor: badge.bg }]}>
                            <Text style={[styles.severityPillText, { color: badge.text }]}>
                              {v.severity.toUpperCase()}
                            </Text>
                          </View>
                        </View>
                        {v.evidence ? (
                          <Text style={styles.evidenceQuote}>“{v.evidence}”</Text>
                        ) : null}
                      </View>
                    );
                  })
                : fallbackViolations.map((v, i) => (
                    <Text key={i} style={styles.violationItem}>
                      • {v}
                    </Text>
                  ))}
            </>
          )}

          {result.rawRedFlags && result.rawRedFlags.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>All Policy Flags Found</Text>
              {result.rawRedFlags.map((flag, index) => (
                <Text key={index} style={styles.flagItem}>
                  • {flag}
                </Text>
              ))}
            </>
          )}

          <TouchableOpacity style={styles.shareButton} onPress={handleShare} activeOpacity={0.8}>
            <Text style={styles.shareButtonText}>📤 Share Audit Report</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* AI Disclaimer Box */}
      <View style={styles.disclaimerContainer}>
        <Text style={styles.disclaimerText}>
          ⚠️ <Text style={{ fontWeight: 'bold' }}>AI Disclaimer:</Text> PolAI uses artificial intelligence to analyze privacy documents. Summaries and scores are generated automatically and may contain inaccuracies. Please review official privacy policies directly for full legal terms.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, flexGrow: 1, alignItems: 'center', backgroundColor: '#121212' },
  topHeader: { width: '100%', maxWidth: 500, flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  headerLogo: { width: 44, height: 44, marginRight: 12, borderRadius: 8 },
  headerTitleContainer: { flex: 1, justifyContent: 'center' },
  title: { fontSize: 26, fontWeight: 'bold', lineHeight: 30, color: '#ffffff' },
  subtitle: { fontSize: 12, marginTop: 1, color: '#b0b0b0' },
  searchSection: { width: '100%', maxWidth: 500, position: 'relative', zIndex: 10, marginBottom: 20 },
  inputContainer: { flexDirection: 'row', width: '100%' },
  inputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderWidth: 1,
    borderRadius: 8,
    backgroundColor: '#1e1e1e',
    borderColor: '#333333',
  },
  input: {
    flex: 1,
    height: '100%',
    paddingLeft: 12,
    paddingRight: 6,
    fontSize: 14,
    color: '#ffffff',
  },
  clearButton: { paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center', height: '100%' },
  clearButtonText: { color: '#999999', fontSize: 20, lineHeight: 22 },
  button: { backgroundColor: '#0066cc', paddingHorizontal: 20, justifyContent: 'center', borderRadius: 8, marginLeft: 8 },
  buttonText: { color: '#fff', fontWeight: 'bold' },
  searchingIndicator: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  dropdown: {
    position: 'absolute',
    top: 52,
    left: 0,
    right: 0,
    borderRadius: 8,
    borderWidth: 1,
    zIndex: 100,
    elevation: 5,
    overflow: 'hidden',
    backgroundColor: '#1e1e1e',
    borderColor: '#333333',
  },
  dropdownItem: { flexDirection: 'row', alignItems: 'center', padding: 10, borderBottomWidth: 1, borderBottomColor: '#333333' },
  appIcon: { width: 36, height: 36, borderRadius: 8, marginRight: 12 },
  appIconFallback: { backgroundColor: '#2c2c2c' },
  appNameText: { fontWeight: 'bold', fontSize: 14, color: '#ffffff' },
  loadingCard: {
    width: '100%',
    maxWidth: 500,
    padding: 30,
    borderRadius: 12,
    backgroundColor: '#1e1e1e',
    alignItems: 'center',
    marginBottom: 20,
    borderColor: '#333333',
    borderWidth: 1,
  },
  loadingText: {
    color: '#b0b0b0',
    marginTop: 12,
    fontSize: 13,
    textAlign: 'center',
  },
  error: { color: '#ef5350', marginBottom: 16, width: '100%', maxWidth: 500, textAlign: 'center' },
  card: {
    width: '100%',
    maxWidth: 500,
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    backgroundColor: '#1e1e1e',
    borderColor: '#333333',
    marginBottom: 20,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333333',
  },
  appName: { fontSize: 20, fontWeight: 'bold', color: '#ffffff' },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  sourcePill: {
    backgroundColor: 'rgba(0, 102, 204, 0.18)',
    borderColor: 'rgba(77, 163, 255, 0.35)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  sourcePillText: { color: '#8ab4f8', fontSize: 10, fontWeight: '600' },
  metaText: { color: '#b0b0b0', fontSize: 11 },
  effectiveDate: { color: '#b0b0b0', fontSize: 11, marginTop: 6 },
  sourceLinkText: { color: '#4da3ff', fontSize: 12, fontWeight: '600' },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', marginTop: 14, marginBottom: 6, color: '#ffffff' },
  bodyText: { fontSize: 14, lineHeight: 20, color: '#b0b0b0' },
  violationCard: {
    marginTop: 6,
    padding: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(239, 83, 80, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(239, 83, 80, 0.25)',
  },
  violationTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
  violationTitle: { flex: 1, fontSize: 13, color: '#ef5350', fontWeight: '600', lineHeight: 18 },
  severityPill: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  severityPillText: { fontSize: 10, fontWeight: 'bold' },
  evidenceQuote: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 17,
    fontStyle: 'italic',
    color: '#d0d0d0',
    borderLeftWidth: 2,
    borderLeftColor: 'rgba(239, 83, 80, 0.5)',
    paddingLeft: 8,
  },
  violationItem: { fontSize: 13, color: '#ef5350', fontWeight: '600', marginTop: 4, lineHeight: 18 },
  flagItem: { fontSize: 13, marginTop: 4, lineHeight: 18, color: '#b0b0b0' },
  shareButton: {
    marginTop: 20,
    backgroundColor: '#282828',
    borderWidth: 1,
    borderColor: '#0066cc',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  shareButtonText: {
    color: '#0066cc',
    fontWeight: 'bold',
    fontSize: 14,
  },
  disclaimerContainer: {
    width: '100%',
    maxWidth: 500,
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: '#2a2a2a',
    marginTop: 10,
    marginBottom: 30,
  },
  disclaimerText: {
    color: '#888888',
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
});
