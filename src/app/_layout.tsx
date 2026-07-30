import { Tabs } from 'expo-router';
import { ThemeProvider, useTheme } from '../context/ThemeContext';

function NavigationLayout() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: isDark ? '#121212' : '#ffffff',
          borderTopColor: isDark ? '#222222' : '#e0e0e0',
          paddingBottom: 8, // Let auto-height handle device safe areas
          paddingTop: 8,
        },
        tabBarActiveTintColor: '#0066cc',
        tabBarInactiveTintColor: isDark ? '#888888' : '#666666',
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: 'bold',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Auditor',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
        }}
      />
    </Tabs>
  );
}

export default function Layout() {
  return (
    <ThemeProvider>
      <NavigationLayout />
    </ThemeProvider>
  );
}
