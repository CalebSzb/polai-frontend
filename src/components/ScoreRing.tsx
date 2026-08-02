import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

interface ScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
}

export function ScoreRing({ score, size = 100, strokeWidth = 8 }: ScoreRingProps) {
  // SVG Geometry Math
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.min(Math.max(score, 0), 100);
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;

  // Dynamic Color & Risk Label logic
  const getRiskDetails = (val: number) => {
    if (val >= 80) {
      return {
        color: '#4caf50', // Emerald Green
        label: 'PROTECTED',
        bgColor: 'rgba(76, 175, 80, 0.15)',
      };
    }
    if (val >= 50) {
      return {
        color: '#ff9800', // Amber / Orange
        label: 'MODERATE RISK',
        bgColor: 'rgba(255, 152, 0, 0.15)',
      };
    }
    return {
      color: '#f44336', // Crimson Red
      label: 'HIGH RISK',
      bgColor: 'rgba(244, 67, 54, 0.15)',
    };
  };

  const risk = getRiskDetails(clampedScore);

  return (
    <View style={styles.container}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size}>
          <G rotation="-90" origin={`${size / 2}, ${size / 2}`}>
            {/* Background Track Circle */}
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke="#2a2a2a"
              strokeWidth={strokeWidth}
              fill="transparent"
            />
            {/* Foreground Score Ring Arc */}
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={risk.color}
              strokeWidth={strokeWidth}
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
            />
          </G>
        </Svg>

        {/* Center Text (Score / 100) */}
        <View style={styles.centerTextContainer}>
          <Text style={styles.scoreText}>{clampedScore}</Text>
          <Text style={styles.maxText}>/100</Text>
        </View>
      </View>

      {/* Risk Badge Pill below the ring */}
      <View style={[styles.badge, { backgroundColor: risk.bgColor, borderColor: risk.color }]}>
        <Text style={[styles.badgeText, { color: risk.color }]}>{risk.label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerTextContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    lineHeight: 28,
  },
  maxText: {
    fontSize: 10,
    color: '#888888',
    marginTop: -2,
  },
  badge: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
});
