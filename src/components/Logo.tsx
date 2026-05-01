import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { SvgUri } from 'react-native-svg';

interface LogoProps {
  iconSlug?: string | null;
  iconColor?: string | null;
  customUri?: string | null;
  name: string;
  size?: number;
}

function hash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const FALLBACK_COLORS = [
  '#6750A4', '#1976D2', '#388E3C', '#D32F2F', '#F57C00',
  '#7B1FA2', '#0097A7', '#5D4037', '#455A64', '#C2185B',
];

const failedSlugs = new Set<string>();

function LetterBadge({ name, iconColor, size }: { name: string; iconColor?: string | null; size: number }) {
  const bg = iconColor && iconColor !== '#000000'
    ? iconColor
    : FALLBACK_COLORS[hash(name) % FALLBACK_COLORS.length];
  const letter = (name.trim()[0] ?? '?').toUpperCase();
  return (
    <View
      style={[
        styles.fallback,
        { width: size, height: size, borderRadius: size * 0.2, backgroundColor: bg },
      ]}
    >
      <Text style={[styles.letter, { fontSize: size * 0.5 }]}>{letter}</Text>
    </View>
  );
}

export function Logo({ iconSlug, iconColor, customUri, name, size = 48 }: LogoProps) {
  const [svgFailed, setSvgFailed] = useState(
    iconSlug ? failedSlugs.has(iconSlug) : false,
  );

  if (customUri) {
    return (
      <Image
        source={{ uri: customUri }}
        style={{ width: size, height: size, borderRadius: size * 0.2 }}
        contentFit="cover"
      />
    );
  }

  if (iconSlug && !svgFailed) {
    const hex = (iconColor ?? '').replace('#', '') || undefined;
    const url = hex
      ? `https://cdn.simpleicons.org/${iconSlug}/${hex}`
      : `https://cdn.simpleicons.org/${iconSlug}`;
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.2,
          backgroundColor: '#FFFFFF',
          alignItems: 'center',
          justifyContent: 'center',
          padding: size * 0.15,
        }}
      >
        <SvgUri
          uri={url}
          width={size * 0.7}
          height={size * 0.7}
          onError={() => {
            failedSlugs.add(iconSlug);
            setSvgFailed(true);
          }}
        />
      </View>
    );
  }

  return <LetterBadge name={name} iconColor={iconColor} size={size} />;
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center' },
  letter: { color: '#FFFFFF', fontWeight: '700' },
});
