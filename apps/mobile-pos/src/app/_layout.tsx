import '@/global.css';

import { DarkTheme, DefaultTheme, Slot, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Provider as JotaiProvider } from 'jotai';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';

SplashScreen.preventAutoHideAsync();

/**
 * Providers only. The chrome moved down into `(app)/_layout.tsx` because the
 * login screen in `(auth)/` must not render the sidebar — see those two layouts
 * for the session split.
 */
export default function RootLayout() {
  const colorScheme = useColorScheme();
  const mode = colorScheme === 'dark' ? 'dark' : 'light';
  return (
    <JotaiProvider>
      <GluestackUIProvider mode={mode}>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <AnimatedSplashOverlay />
          <Slot />
        </ThemeProvider>
      </GluestackUIProvider>
    </JotaiProvider>
  );
}
