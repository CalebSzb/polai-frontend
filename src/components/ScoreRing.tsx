import React, { useEffect, useRef } from 'react';
import { Animated, View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { getRiskDetails } from '../lib/privacy';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface ScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
}

export function ScoreRing({ score, size = 100, strokeWidth = 8 }: ScoreRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.min(Math.max(score, 0), 100);
  const targetOffset = circumference - (clampedScore / 100) * circumference;

  const animatedOffset = useRef(new Animated.Value(circumference)).current;

  useEffect(() => {
    Animated.timing(animatedOffset, {
      toValue: targetOffset,
      duration: 500,
      useNativeDriver: false,
    }).start();
  }, [animatedOffset, targetOffset]);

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
            <AnimatedCircle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={risk.color}
              strokeWidth={strokeWidth}
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={animatedOffset}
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
