import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { type PrimitiveAtom } from 'jotai';
import { memo } from 'react';
import { type TextInputProps, View } from 'react-native';

import { Button, ButtonSpinner, ButtonText } from '@/components/ui/button';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { Input, InputField } from '@/components/ui/input';
import { Text } from '@/components/ui/text';

import {
  authEmailAtom,
  authErrorAtom,
  authModeAtom,
  authNameAtom,
  authPasswordAtom,
  authPendingAtom,
  canSubmitAuthAtom,
  signInWithGoogleAtom,
  submitCredentialsAtom,
  toggleAuthModeAtom,
} from '../state/auth-atoms';

type FieldProps = {
  label: string;
  valueAtom: PrimitiveAtom<string>;
} & Pick<
  TextInputProps,
  | 'placeholder'
  | 'keyboardType'
  | 'autoCapitalize'
  | 'autoComplete'
  | 'secureTextEntry'
  | 'onSubmitEditing'
  | 'returnKeyType'
>;

/**
 * Parameterised by its atom rather than by value + onChange, so a keystroke
 * re-renders this field alone and never the form around it.
 */
const Field = memo(function Field({ label, valueAtom, ...input }: FieldProps) {
  const [value, setValue] = useAtom(valueAtom);

  return (
    <View className="gap-1.5">
      <Text size="sm" className="font-medium text-foreground">
        {label}
      </Text>
      <Input className="h-11">
        <InputField value={value} onChangeText={setValue} {...input} />
      </Input>
    </View>
  );
});

/** Only part of the form in sign-up mode, so it owns that subscription. */
const NameField = memo(function NameField() {
  const mode = useAtomValue(authModeAtom);
  if (mode !== 'signup') {
    return null;
  }

  return (
    <Field
      label="Nama"
      valueAtom={authNameAtom}
      placeholder="Nama kasir"
      autoCapitalize="words"
      autoComplete="name"
      returnKeyType="next"
    />
  );
});

const ErrorBanner = memo(function ErrorBanner() {
  const error = useAtomValue(authErrorAtom);
  if (!error) {
    return null;
  }

  return (
    <View className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2">
      <Text size="sm" className="text-destructive">
        {error}
      </Text>
    </View>
  );
});

const SubmitButton = memo(function SubmitButton() {
  const mode = useAtomValue(authModeAtom);
  const canSubmit = useAtomValue(canSubmitAuthAtom);
  const pending = useAtomValue(authPendingAtom);
  const submit = useSetAtom(submitCredentialsAtom);

  return (
    <Button
      size="lg"
      variant="default"
      isDisabled={!canSubmit}
      onPress={() => submit()}
      className="h-11">
      {pending ? <ButtonSpinner /> : null}
      <ButtonText>{mode === 'signup' ? 'Daftar' : 'Masuk'}</ButtonText>
    </Button>
  );
});

const GoogleButton = memo(function GoogleButton() {
  const pending = useAtomValue(authPendingAtom);
  const signInWithGoogle = useSetAtom(signInWithGoogleAtom);

  return (
    <Button
      size="lg"
      variant="outline"
      isDisabled={pending}
      onPress={() => signInWithGoogle()}
      className="h-11">
      <ButtonText>Lanjut dengan Google</ButtonText>
    </Button>
  );
});

const ModeSwitch = memo(function ModeSwitch() {
  const mode = useAtomValue(authModeAtom);
  const toggle = useSetAtom(toggleAuthModeAtom);

  return (
    <View className="flex-row items-center justify-center gap-1">
      <Text size="sm" className="text-muted-foreground">
        {mode === 'signin' ? 'Belum punya akun?' : 'Sudah punya akun?'}
      </Text>
      <Button variant="link" size="sm" onPress={() => toggle()} className="px-1">
        <ButtonText>{mode === 'signin' ? 'Daftar' : 'Masuk'}</ButtonText>
      </Button>
    </View>
  );
});

const FormHeading = memo(function FormHeading() {
  const mode = useAtomValue(authModeAtom);

  return (
    <View className="gap-1">
      <Heading size="xl" className="text-foreground">
        {mode === 'signup' ? 'Buat akun kasir' : 'Masuk'}
      </Heading>
      <Text size="sm" className="text-muted-foreground">
        Backsite POS
      </Text>
    </View>
  );
});

/**
 * Reads no atoms itself, so it renders once: every update lands on the leaf
 * that subscribes to it.
 */
export function LoginForm() {
  return (
    <View className="w-full max-w-sm gap-5 rounded-xl border border-border bg-card p-6">
      <FormHeading />

      <View className="gap-4">
        <NameField />

        <Field
          label="Email"
          valueAtom={authEmailAtom}
          placeholder="kasir@backsite.dev"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          returnKeyType="next"
        />

        <Field
          label="Password"
          valueAtom={authPasswordAtom}
          placeholder="Minimal 8 karakter"
          autoCapitalize="none"
          autoComplete="password"
          secureTextEntry
          returnKeyType="go"
        />

        <ErrorBanner />
        <SubmitButton />
      </View>

      <View className="flex-row items-center gap-3">
        <Divider className="flex-1 bg-border" />
        <Text size="xs" className="text-muted-foreground">
          atau
        </Text>
        <Divider className="flex-1 bg-border" />
      </View>

      <GoogleButton />
      <ModeSwitch />
    </View>
  );
}
