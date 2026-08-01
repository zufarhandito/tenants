import { Redirect } from 'expo-router';

// Order is the cashier's landing screen.
export default function Index() {
  return <Redirect href="/order" />;
}
