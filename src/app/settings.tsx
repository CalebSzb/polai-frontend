import React, { useState, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Switch,
  TouchableOpacity,
  Alert,
  Image,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';

export const PREFS_KEY = '@polai_user_preferences';
export const HISTORY_KEY = '@polai_scan_history';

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
  privacyScore: number;
  summary: string;
  violations: string[];
  rawRedFlags: string[];
  scannedAt?: string;
  url?: string;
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

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const [prefs, setPrefs] = useState<UserPreferences>(defaultPreferences);
  const [history, setHistory] = useState<AnalysisResult[]>([]);
  const [expandedItem, setExpandedItem] = useState<number | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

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

  const openDonateLink = async () => {
    const kofiUrl = 'https://ko-fi.com/polai';
    try {
      await WebBrowser.openBrowserAsync(kofiUrl);
    } catch (error) {
      Alert.alert('Error', 'Could not open donation page.');
    }
  };

  const openPrivacyPolicy = async () => {
    const privacyPolicyUrl = 'https://gist.github.com/CalebSzb/eb91cb3440c3dda24db954b5fd63f110';
    try {
      await WebBrowser.openBrowserAsync(privacyPolicyUrl);
    } catch (error) {
      Alert.alert('Error', 'Could not open privacy policy.');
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

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        {
          paddingTop: Math.max(insets.top + 10, 20),
        },
      ]}
    >
      {/* Brand Header */}
      <View style={styles.headerContainer}>
        <Image
          source={require('../../assets/images/logo.png')}
          style={styles.headerLogo}
          resizeMode="contain"
        />
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Text style={styles.title}>Settings & History</Text>
          <Text style={styles.subtitle}>
            Manage privacy boundaries, donations & past audits
          </Text>
        </View>
      </View>

      {/* Support / Donation Card */}
      <View style={styles.card}>
        <Text style={styles.cardHeader}>Support PolAI</Text>
        <Text style={styles.supportSubtext}>
          PolAI is 100% free, private, and ad-free. If you find it helpful, consider supporting cloud server costs!
        </Text>
        <TouchableOpacity style={styles.kofiButton} onPress={openDonateLink} activeOpacity={0.85}>
          <Text style={styles.kofiButtonText}>☕ Buy Me a Coffee on Ko-fi</Text>
        </TouchableOpacity>
      </View>

      {/* Default Privacy Boundaries */}
      <View style={styles.card}>
        <Text style={styles.cardHeader}>Default Privacy Boundaries</Text>
        <ToggleRow label="Block Data Sharing & Selling" value={prefs.blockDataSharing} onChange={(v) => updatePreference('blockDataSharing', v)} />
        <ToggleRow label="Block Location Tracking (GPS/IP)" value={prefs.blockLocationTracking} onChange={(v) => updatePreference('blockLocationTracking', v)} />
        <ToggleRow label="Block AI Model Training on Content" value={prefs.blockAiTraining} onChange={(v) => updatePreference('blockAiTraining', v)} />
        <ToggleRow label="Block Biometrics / Facial Scans" value={prefs.blockBiometrics} onChange={(v) => updatePreference('blockBiometrics', v)} />
        <ToggleRow label="Block Targeted Ad Identifiers (IDFA)" value={prefs.blockAdIdentifiers} onChange={(v) => updatePreference('blockAdIdentifiers', v)} />
        <ToggleRow label="Block Indefinite Data Retention" value={prefs.blockIndefiniteRetention} onChange={(v) => updatePreference('blockIndefiniteRetention', v)} />
        <ToggleRow label="Block Clipboard / Sensor Access" value={prefs.blockClipboardAccess} onChange={(v) => updatePreference('blockClipboardAccess', v)} />
        <ToggleRow label="Block Contact List Syncing" value={prefs.blockContactSync} onChange={(v) => updatePreference('blockContactSync', v)} />
      </View>

      {/* Scan History Section */}
      <View style={styles.card}>
        <View style={styles.historyHeaderRow}>
          <Text style={[styles.cardHeader, { marginBottom: 0 }]}>Scan History</Text>
          {history.length > 0 && (
            <TouchableOpacity onPress={clearAllHistory}>
              <Text style={{ color: '#ef5350', fontSize: 13, fontWeight: 'bold' }}>Clear All</Text>
            </TouchableOpacity>
          )}
        </View>

        {history.length === 0 ? (
          <Text style={styles.emptyText}>No past scans stored yet.</Text>
        ) : (
          history.map((item, idx) => (
            <TouchableOpacity
              key={idx}
              style={styles.historyRow}
              onPress={() => setExpandedItem(expandedItem === idx ? null : idx)}
              activeOpacity={0.7}
            >
              <View style={styles.historyMainContent}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.historyAppName} numberOfLines={1}>
                    {item.appName}
                  </Text>
                  {item.scannedAt && (
                    <Text style={{ color: '#b0b0b0', fontSize: 11, marginTop: 2 }}>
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
                  <Text style={styles.historySummary}>{item.summary}</Text>
                  {item.violations && item.violations.length > 0 && (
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

      {/* About & Legal Card */}
      <View style={styles.card}>
        <Text style={styles.cardHeader}>About & Legal</Text>
        <TouchableOpacity
          style={styles.outlineButton}
          onPress={openPrivacyPolicy}
          activeOpacity={0.7}
        >
          <Text style={styles.outlineButtonText}>
            📜 View PolAI Privacy Policy
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel} numberOfLines={2}>
        {label}
      </Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: '#767577', true: '#0066cc' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, flexGrow: 1, alignItems: 'center', backgroundColor: '#121212' },
  headerContainer: { width: '100%', maxWidth: 500, flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  headerLogo: { width: 44, height: 44, marginRight: 12, borderRadius: 8 },
  title: { fontSize: 26, fontWeight: 'bold', lineHeight: 30, color: '#ffffff' },
  subtitle: { fontSize: 12, marginTop: 1, color: '#b0b0b0' },
  card: {
    width: '100%',
    maxWidth: 500,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    backgroundColor: '#1e1e1e',
    borderColor: '#333333',
  },
  cardHeader: { fontSize: 16, fontWeight: 'bold', marginBottom: 12, color: '#ffffff' },
  supportSubtext: { fontSize: 13, lineHeight: 18, marginBottom: 14, color: '#b0b0b0' },
  kofiButton: { backgroundColor: '#FF5E5B', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 8, alignItems: 'center' },
  kofiButtonText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 14 },
  outlineButton: { borderWidth: 1, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', borderColor: '#333333' },
  outlineButtonText: { fontSize: 14, fontWeight: '600', color: '#ffffff' },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#333333' },
  toggleLabel: { fontSize: 14, flex: 1, paddingRight: 10, color: '#ffffff' },
  historyHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  emptyText: { fontSize: 13, fontStyle: 'italic', paddingVertical: 8, color: '#b0b0b0' },
  historyRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#333333' },
  historyMainContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  historyAppName: { fontSize: 15, fontWeight: 'bold', color: '#ffffff' },
  scoreBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, minWidth: 60, alignItems: 'center' },
  scoreText: { color: '#ffffff', fontWeight: 'bold', fontSize: 12 },
  historyDetails: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' },
  historySummary: { fontSize: 12, lineHeight: 18, color: '#b0b0b0' },
});
