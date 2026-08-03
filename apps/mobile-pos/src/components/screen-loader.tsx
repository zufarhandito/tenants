import { View } from 'react-native';

import { Spinner } from '@/components/ui/spinner';

/** Full-screen placeholder while a layout decides what to render. */
export function ScreenLoader() {
  return (
    <View className="flex-1 items-center justify-center bg-background">
      <Spinner size="large" />
    </View>
  );
}
