import { MD3LightTheme, MD3DarkTheme, configureFonts } from 'react-native-paper';

const fontConfig = configureFonts({ config: { fontFamily: undefined } });

/**
 * Sıcak-minimalist palet:
 * - Krem zemin, off-white yüzey
 * - Koyu orman yeşili (primary)
 * - Sıcak koral (accent)
 * - Stone nötrleri
 */
export const lightTheme = {
  ...MD3LightTheme,
  fonts: fontConfig,
  roundness: 4,
  colors: {
    ...MD3LightTheme.colors,
    primary: '#1F3D2E',           // forest green — birincil vurgu
    onPrimary: '#FAF7F2',
    primaryContainer: '#1F3D2E',  // hero kart için tam yeşil
    onPrimaryContainer: '#FAF7F2',
    secondary: '#8B5A3C',         // toprak/sienna
    onSecondary: '#FAF7F2',
    secondaryContainer: '#F5E8D9',
    onSecondaryContainer: '#3D2818',
    tertiary: '#D9603F',          // sıcak koral — sadece accent
    onTertiary: '#FAF7F2',
    tertiaryContainer: '#FFE0D2',
    onTertiaryContainer: '#5C1F0E',
    error: '#B23A2C',
    onError: '#FAF7F2',
    errorContainer: '#FAD9D2',
    onErrorContainer: '#5C1410',
    background: '#FAF7F2',         // krem
    onBackground: '#1A1916',
    surface: '#FFFFFF',
    onSurface: '#1A1916',
    surfaceVariant: '#F0EBE3',     // hafif krem yüzey
    onSurfaceVariant: '#5C5852',
    outline: '#B8B0A4',
    outlineVariant: '#E5DFD4',
    elevation: {
      level0: 'transparent',
      level1: '#F5F1E8',
      level2: '#F0EBE0',
      level3: '#EBE5D6',
      level4: '#E5DECE',
      level5: '#DED5C2',
    },
  },
};

export const darkTheme = {
  ...MD3DarkTheme,
  fonts: fontConfig,
  roundness: 4,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#A8D4B8',           // pastel sage
    onPrimary: '#0F2419',
    primaryContainer: '#1F3D2E',
    onPrimaryContainer: '#D4E8DD',
    secondary: '#D4A57E',
    onSecondary: '#3D2818',
    secondaryContainer: '#5C3D24',
    onSecondaryContainer: '#F5E8D9',
    tertiary: '#FF8A6B',          // koyu modda daha parlak koral
    onTertiary: '#3D1408',
    tertiaryContainer: '#7A2814',
    onTertiaryContainer: '#FFE0D2',
    error: '#F5A89D',
    onError: '#3D1408',
    errorContainer: '#7A2418',
    onErrorContainer: '#FAD9D2',
    background: '#12100D',         // çok koyu krem-siyah
    onBackground: '#EFE9DC',
    surface: '#1A1813',
    onSurface: '#EFE9DC',
    surfaceVariant: '#24211B',
    onSurfaceVariant: '#A8A296',
    outline: '#5C5852',
    outlineVariant: '#2E2B25',
    elevation: {
      level0: 'transparent',
      level1: '#1F1C16',
      level2: '#24211A',
      level3: '#29251D',
      level4: '#2E2A21',
      level5: '#332E25',
    },
  },
};
