import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, Switch, TouchableOpacity, Alert, Image } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const PREFS_KEY = '@polai_user_preferences';
export const HISTORY_KEY = '@polai_scan_history';

export interface UserPreferences {
  isDarkMode: boolean;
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
  privacyScore: number;
  summary: string;
  violations: string[];
  rawRedFlags: string[];
  scannedAt?: string;
  url?: string;
}

export const defaultPreferences: UserPreferences = {
  isDarkMode: true,
  blockDataSharing: true,
  blockLocationTracking: true,
  blockAiTraining: true,
  blockClipboardAccess: false,
  blockBiometrics: true,
  blockAdIdentifiers: true,
  blockContactSync: false,
  blockIndefiniteRetention: true,
};

export default function SettingsScreen() {
  const [prefs, setPrefs] = useState<UserPreferences>(defaultPreferences);
  const [history, setHistory] = useState<AnalysisResult[]>([]);
  const [expandedItem, setExpandedItem] = useState<number | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [storedPrefs, storedHistory] = await Promise.all([
        AsyncStorage.getItem(PREFS_KEY),
        AsyncStorage.getItem(HISTORY_KEY),
      ]);
      if (storedPrefs) setPrefs(JSON.parse(storedPrefs));
      if (storedHistory) setHistory(JSON.parse(storedHistory));
    } catch (err) {
      console.error('Failed to load settings data', err);
    }
  };

  const updatePreference = async (key: keyof UserPreferences, value: boolean) => {
    const updated = { ...prefs, [key]: value };
    setPrefs(updated);
    try {
      await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error('Failed to save preferences', err);
    }
  };

  const clearAllHistory = async () => {
    try {
      await AsyncStorage.removeItem(HISTORY_KEY);
      setHistory([]);
      Alert.alert('Success', 'Scan history cleared.');
    } catch (err) {
      Alert.alert('Error', 'Failed to clear history.');
    }
  };

  const theme = prefs.isDarkMode ? darkTheme : lightTheme;

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Brand Header with Logo */}
      <View style={styles.headerContainer}>
        <Image
          source={require('../../assets/images/logo.png')}
          style={styles.headerLogo}
          resizeMode="contain"
        />
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Text style={[styles.title, { color: theme.text }]}>Settings & History</Text>
          <Text style={[styles.subtitle, { color: theme.subtext }]}>Manage your privacy boundaries and past audits</Text>
        </View>
      </View>

      {/* Appearance */}
      <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
        <Text style={[styles.cardHeader, { color: theme.text }]}>Appearance</Text>
        <ToggleRow
          label="Dark Mode"
          value={prefs.isDarkMode}
          onChange={(v) => updatePreference('isDarkMode', v)}
          theme={theme}
        />
      </View>

      {/* Default Privacy Boundaries */}
      <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
        <Text style={[styles.cardHeader, { color: theme.text }]}>Default Privacy Boundaries</Text>
        <ToggleRow label="Block Data Sharing & Selling" value={prefs.blockDataSharing} onChange={(v) => updatePreference('blockDataSharing', v)} theme={theme} />
        <ToggleRow label="Block Location Tracking (GPS/IP)" value={prefs.blockLocationTracking} onChange={(v) => updatePreference('blockLocationTracking', v)} theme={theme} />
        <ToggleRow label="Block AI Model Training on Content" value={prefs.blockAiTraining} onChange={(v) => updatePreference('blockAiTraining', v)} theme={theme} />
        <ToggleRow label="Block Biometrics / Facial Scans" value={prefs.blockBiometrics} onChange={(v) => updatePreference('blockBiometrics', v)} theme={theme} />
        <ToggleRow label="Block Targeted Ad Identifiers (IDFA)" value={prefs.blockAdIdentifiers} onChange={(v) => updatePreference('blockAdIdentifiers', v)} theme={theme} />
        <ToggleRow label="Block Indefinite Data Retention" value={prefs.blockIndefiniteRetention} onChange={(v) => updatePreference('blockIndefiniteRetention', v)} theme={theme} />
        <ToggleRow label="Block Clipboard / Sensor Access" value={prefs.blockClipboardAccess} onChange={(v) => updatePreference('blockClipboardAccess', v)} theme={theme} />
        <ToggleRow label="Block Contact List Syncing" value={prefs.blockContactSync} onChange={(v) => updatePreference('blockContactSync', v)} theme={theme} />
      </View>

      {/* Scan History Section */}
      <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.border }]}>
        <View style={styles.historyHeaderRow}>
          <Text style={[styles.cardHeader, { color: theme.text, marginBottom: 0 }]}>Scan History</Text>
          {history.length > 0 && (
            <TouchableOpacity onPress={clearAllHistory}>
              <Text style={{ color: '#ef5350', fontSize: 13, fontWeight: 'bold' }}>Clear All</Text>
            </TouchableOpacity>
          )}
        </View>

        {history.length === 0 ? (
          <Text style={[styles.emptyText, { color: theme.subtext }]}>No past scans stored yet.</Text>
        ) : (
          history.map((item, idx) => (
            <TouchableOpacity
              key={idx}
              style={[styles.historyRow, { borderBottomColor: theme.border }]}
              onPress={() => setExpandedItem(expandedItem === idx ? null : idx)}
              activeOpacity={0.7}
            >
              <View style={styles.historyMainContent}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[styles.historyAppName, { color: theme.text }]} numberOfLines={1}>
                    {item.appName}
                  </Text>
                  {item.scannedAt && (
                    <Text style={{ color: theme.subtext, fontSize: 11, marginTop: 2 }}>
                      Scanned at {item.scannedAt}
                    </Text>
                  )}
                </View>

                <View style={[styles.scoreBadge, { backgroundColor: item.privacyScore >= 70 ? '#2e7d32' : '#c62828' }]}>
                  <Text style={styles.scoreText}>{item.privacyScore}/100</Text>
                </View>
              </View>

              {/* Expandable Details */}
              {expandedItem === idx && (
                <View style={styles.historyDetails}>
                  <Text style={[styles.historySummary, { color: theme.subtext }]}>{item.summary}</Text>
                  {item.violations.length > 0 && (
                    <View style={{ marginTop: 8 }}>
                      <Text style={{ color: '#ef5350', fontSize: 12, fontWeight: 'bold' }}>Violations:</Text>
                      {item.violations.map((v, i) => (
                        <Text key={i} style={{ color: '#ef5350', fontSize: 12, marginTop: 2 }}>• {v}</Text>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </TouchableOpacity>
          ))
        )}
      </View>
    </ScrollView>
  );
}

function ToggleRow({ label, value, onChange, theme }: { label: string; value: boolean; onChange: (v: boolean) => void; theme: any }) {
  return (
    <View style={[styles.toggleRow, { borderBottomColor: theme.border }]}>
      <Text style={[styles.toggleLabel, { color: theme.text }]} numberOfLines={2}>
        {label}
      </Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: '#767577', true: '#0066cc' }} />
    </View>
  );
}

const lightTheme = { bg: '#f8f9fa', cardBg: '#ffffff', text: '#1a1a1a', subtext: '#555555', border: '#e0e0e0' };
const darkTheme = { bg: '#121212', cardBg: '#1e1e1e', text: '#ffffff', subtext: '#b0b0b0', border: '#333333' };

const styles = StyleSheet.create({
  container: { padding: 20, flexGrow: 1, alignItems: 'center' },
  headerContainer: { width: '100%', maxWidth: 500, flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  headerLogo: { width: 44, height: 44, marginRight: 12, borderRadius: 8 },
  title: { fontSize: 26, fontWeight: 'bold', lineHeight: 30 },
  subtitle: { fontSize: 12, marginTop: 1 },
  card: { width: '100%', maxWidth: 500, borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1 },
  cardHeader: { fontSize: 16, fontWeight: 'bold', marginBottom: 12 },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1 },
  toggleLabel: { fontSize: 14, flex: 1, paddingRight: 10 },
  historyHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  emptyText: { fontSize: 13, fontStyle: 'italic', paddingVertical: 8 },
  historyRow: { paddingVertical: 12, borderBottomWidth: 1 },
  historyMainContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  historyAppName: { fontSize: 15, fontWeight: 'bold' },
  scoreBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, minWidth: 60, alignItems: 'center' },
  scoreText: { color: '#ffffff', fontWeight: 'bold', fontSize: 12 },
  historyDetails: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
  historySummary: { fontSize: 12, lineHeight: 18 },
});
