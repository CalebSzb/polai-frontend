import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Image,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import {
  PREFS_KEY,
  HISTORY_KEY,
  defaultPreferences,
  UserPreferences,
  AnalysisResult,
} from './settings';

interface AppSearchResult {
  id: number;
  name: string;
  developer: string;
  icon: string;
  privacyUrl: string;
}

const BACKEND_URL = 'https://polai-backend-wghi.onrender.com';

export default function HomeScreen() {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const isDark = theme === 'dark';

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<AppSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [showDropdown, setShowDropdown] = useState<boolean>(false);

  const [selectedUrl, setSelectedUrl] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [userPrefs, setUserPrefs] = useState<UserPreferences>(defaultPreferences);

  useFocusEffect(
    useCallback(() => {
      loadPreferences();
    }, [])
  );

  const loadPreferences = async () => {
    try {
      const stored = await AsyncStorage.getItem(PREFS_KEY);
      if (stored) {
        setUserPrefs(JSON.parse(stored));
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
        (item) => item.appName.toLowerCase() !== newAudit.appName.toLowerCase()
      );
      const updatedHistory = [newAudit, ...filtered].slice(0, 15);

      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(updatedHistory));
    } catch (err) {
      console.error('Failed to save scan to history', err);
    }
  };

  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const response = await fetch(`${BACKEND_URL}/api/search?q=${encodeURIComponent(searchQuery)}`);
        const data = await response.json();
        if (Array.isArray(data)) {
          setSearchResults(data);
          setShowDropdown(true);
        }
      } catch (err) {
        console.error('Search error:', err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const selectApp = (app: AppSearchResult) => {
    setSearchQuery(app.name);
    setSelectedUrl(app.privacyUrl);
    setShowDropdown(false);
    analyzePolicy(app.privacyUrl);
  };

  const analyzePolicy = async (targetUrl?: string) => {
    const urlToScan = targetUrl || selectedUrl || searchQuery;
    if (!urlToScan.trim()) return;

    setLoading(true);
    setErrorMsg('');
    setResult(null);

    let activePrefs = userPrefs;
    try {
      const stored = await AsyncStorage.getItem(PREFS_KEY);
      if (stored) activePrefs = JSON.parse(stored);
    } catch (e) {}

    try {
      const response = await fetch(`${BACKEND_URL}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlToScan, preferences: activePrefs }),
      });
      const data = await response.json();

      if (response.ok) {
        const auditWithMeta: AnalysisResult = {
          ...data,
          scannedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          url: urlToScan,
        };
        setResult(auditWithMeta);
        // Await history save so AsyncStorage updates immediately
        await saveToHistory(auditWithMeta);
      } else {
        setErrorMsg(data.error || 'Something went wrong.');
      }
    } catch (err) {
      setErrorMsg('Could not connect to PolAI backend server.');
    } finally {
      setLoading(false);
    }
  };

  const activeTheme = isDark ? darkTheme : lightTheme;

  return (
    <ScrollView
      contentContainerStyle={[
        styles.container,
        {
          backgroundColor: activeTheme.bg,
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
          <Text style={[styles.title, { color: activeTheme.text }]}>PolAI</Text>
          <Text style={[styles.subtitle, { color: activeTheme.subtext }]}>
            Automated Privacy Auditor
          </Text>
        </View>
      </View>

      {/* Search Input & Dropdown */}
      <View style={styles.searchSection}>
        <View style={styles.inputContainer}>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: activeTheme.cardBg,
                color: activeTheme.text,
                borderColor: activeTheme.border,
              },
            ]}
            placeholder="Search app (e.g., Spotify, TikTok) or paste URL..."
            placeholderTextColor={activeTheme.subtext}
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              setSelectedUrl(text);
            }}
            autoCapitalize="none"
          />
          <TouchableOpacity style={styles.button} onPress={() => analyzePolicy()} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Scan</Text>}
          </TouchableOpacity>
        </View>

        {isSearching && (
          <View style={styles.searchingIndicator}>
            <ActivityIndicator size="small" color="#0066cc" />
            <Text style={{ color: activeTheme.subtext, marginLeft: 8, fontSize: 12 }}>
              Searching App Store...
            </Text>
          </View>
        )}

        {showDropdown && searchResults.length > 0 && (
          <View
            style={[
              styles.dropdown,
              { backgroundColor: activeTheme.cardBg, borderColor: activeTheme.border },
            ]}
          >
            {searchResults.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.dropdownItem, { borderBottomColor: activeTheme.border }]}
                onPress={() => selectApp(item)}
              >
                <Image source={{ uri: item.icon }} style={styles.appIcon} />
                <View style={{ flex: 1, justifyContent: 'center' }}>
                  <Text style={[styles.appNameText, { color: activeTheme.text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={{ color: activeTheme.subtext, fontSize: 12 }} numberOfLines={1}>
                    {item.developer}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {errorMsg ? <Text style={styles.error}>{errorMsg}</Text> : null}

      {/* Audit Card Result */}
      {result && (
        <View
          style={[
            styles.card,
            { backgroundColor: activeTheme.cardBg, borderColor: activeTheme.border },
          ]}
        >
          <View style={styles.cardHeader}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={[styles.appName, { color: activeTheme.text }]} numberOfLines={2}>
                {result.appName}
              </Text>
              {result.scannedAt && (
                <Text style={{ color: activeTheme.subtext, fontSize: 11, marginTop: 2 }}>
                  Scanned at {result.scannedAt}
                </Text>
              )}
            </View>
            <View
              style={[
                styles.scoreBadge,
                { backgroundColor: result.privacyScore >= 70 ? '#2e7d32' : '#c62828' },
              ]}
            >
              <Text style={styles.scoreText}>{result.privacyScore}/100 Match</Text>
            </View>
          </View>

          <Text style={[styles.sectionTitle, { color: activeTheme.text }]}>Summary</Text>
          <Text style={[styles.bodyText, { color: activeTheme.subtext }]}>{result.summary}</Text>

          {result.violations && result.violations.length > 0 && (
            <>
              <Text style={[styles.sectionTitle, { color: '#ef5350' }]}>
                Boundary Violations ({result.violations.length})
              </Text>
              {result.violations.map((v, i) => (
                <Text key={i} style={styles.violationItem}>
                  • {v}
                </Text>
              ))}
            </>
          )}

          {result.rawRedFlags && result.rawRedFlags.length > 0 && (
            <>
              <Text style={[styles.sectionTitle, { color: activeTheme.text }]}>
                All Policy Flags Found
              </Text>
              {result.rawRedFlags.map((flag, index) => (
                <Text key={index} style={[styles.flagItem, { color: activeTheme.subtext }]}>
                  • {flag}
                </Text>
              ))}
            </>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const lightTheme = { bg: '#f8f9fa', cardBg: '#ffffff', text: '#1a1a1a', subtext: '#555555', border: '#e0e0e0' };
const darkTheme = { bg: '#121212', cardBg: '#1e1e1e', text: '#ffffff', subtext: '#b0b0b0', border: '#333333' };

const styles = StyleSheet.create({
  container: { padding: 20, flexGrow: 1, alignItems: 'center' },
  topHeader: { width: '100%', maxWidth: 500, flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  headerLogo: { width: 44, height: 44, marginRight: 12, borderRadius: 8 },
  headerTitleContainer: { flex: 1, justifyContent: 'center' },
  title: { fontSize: 26, fontWeight: 'bold', lineHeight: 30 },
  subtitle: { fontSize: 12, marginTop: 1 },
  searchSection: { width: '100%', maxWidth: 500, position: 'relative', zIndex: 10, marginBottom: 20 },
  inputContainer: { flexDirection: 'row', width: '100%' },
  input: { flex: 1, height: 48, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontSize: 14 },
  button: { backgroundColor: '#0066cc', paddingHorizontal: 20, justifyContent: 'center', borderRadius: 8, marginLeft: 8 },
  buttonText: { color: '#fff', fontWeight: 'bold' },
  searchingIndicator: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  dropdown: { position: 'absolute', top: 52, left: 0, right: 0, borderRadius: 8, borderWidth: 1, zIndex: 100, elevation: 5, overflow: 'hidden' },
  dropdownItem: { flexDirection: 'row', alignItems: 'center', padding: 10, borderBottomWidth: 1 },
  appIcon: { width: 36, height: 36, borderRadius: 8, marginRight: 12 },
  appNameText: { fontWeight: 'bold', fontSize: 14 },
  error: { color: '#ef5350', marginBottom: 16, width: '100%', maxWidth: 500, textAlign: 'center' },
  card: { width: '100%', maxWidth: 500, borderRadius: 12, padding: 20, borderWidth: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  appName: { fontSize: 20, fontWeight: 'bold' },
  scoreBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, alignSelf: 'flex-start' },
  scoreText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', marginTop: 14, marginBottom: 6 },
  bodyText: { fontSize: 14, lineHeight: 20 },
  violationItem: { fontSize: 13, color: '#ef5350', fontWeight: '600', marginTop: 4, lineHeight: 18 },
  flagItem: { fontSize: 13, marginTop: 4, lineHeight: 18 },
});
