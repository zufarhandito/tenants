import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LoginForm } from '@/modules/auth/components/login-form';

// ScrollView's content container takes a style, not a className — the same
// reason sidebar.tsx sets its width inline.
const CONTENT = {
  flexGrow: 1,
  alignItems: 'center',
  justifyContent: 'center',
  padding: 24,
} as const;

/** Layout only; the form owns every atom it reads. */
export default function LoginScreen() {
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
      <View className="flex-1 bg-background">
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={CONTENT} keyboardShouldPersistTaps="handled">
            <LoginForm />
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}
