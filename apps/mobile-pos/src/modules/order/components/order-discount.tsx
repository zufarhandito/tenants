import { useAtomValue, useSetAtom } from 'jotai';
import { Plus, X } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Input, InputField } from '@/components/ui/input';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import {
  orderDiscountAtom,
  orderIssuesAtom,
  setOrderDiscountAtom,
} from '../state/order-atoms';
import { DISCOUNT_TYPES, type DiscountType } from '../utils/sales-order';

/**
 * Digits only. Keeping the field free of separators means the atom is the one
 * copy of the value — the input renders it straight back, with no local draft
 * state to drift out of sync.
 */
function parseAmount(text: string): number {
  const digits = text.replace(/[^0-9]/g, '');
  return digits === '' ? 0 : Number(digits);
}

function typeLabel(type: DiscountType): string {
  return type === 'PERCENTAGE' ? '%' : 'Rp';
}

function TypeToggle({
  value,
  onChange,
}: {
  value: DiscountType;
  onChange: (type: DiscountType) => void;
}) {
  return (
    <View className="flex-row overflow-hidden rounded-md border border-border">
      {DISCOUNT_TYPES.map((type) => (
        <Pressable
          key={type}
          accessibilityRole="button"
          accessibilityLabel={`Diskon ${typeLabel(type)}`}
          onPress={() => onChange(type)}
          className={`px-3 py-1.5 ${
            value === type ? 'bg-secondary' : 'bg-transparent'
          }`}>
          <Text
            size="xs"
            className={
              value === type ? 'font-medium text-foreground' : 'text-muted-foreground'
            }>
            {typeLabel(type)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Order-level validation, e.g. a discount larger than the subtotal. */
function OrderIssues() {
  const issues = useAtomValue(orderIssuesAtom);
  if (issues.length === 0) return null;

  return (
    <View className="gap-0.5">
      {issues.map((issue) => (
        <Text key={issue.code} size="xs" className="text-destructive">
          {issue.message}
        </Text>
      ))}
    </View>
  );
}

/**
 * The transaction-wide discount. It writes straight to the atom on every
 * keystroke, so the summary around it recalculates as the digits land — there
 * is no Calculate button anywhere in this screen. The resulting amount is not
 * rendered here: it arrives in the summary as a pipeline adjustment row.
 */
export function OrderDiscountControl() {
  const discount = useAtomValue(orderDiscountAtom);
  const setOrderDiscount = useSetAtom(setOrderDiscountAtom);

  if (!discount) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => setOrderDiscount({ type: 'FIXED', value: 0 })}
        className="flex-row items-center gap-1.5 self-start rounded-md py-1 active:bg-secondary">
        <Icon as={Plus} size="xs" className="text-muted-foreground" />
        <Text size="xs" className="text-muted-foreground">
          Tambah diskon order
        </Text>
      </Pressable>
    );
  }

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text size="sm" className="text-muted-foreground">
          Diskon order
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hapus diskon order"
          onPress={() => setOrderDiscount(undefined)}
          className="rounded p-1 active:bg-secondary">
          <Icon as={X} size="xs" className="text-muted-foreground" />
        </Pressable>
      </View>

      <View className="flex-row items-center gap-2">
        <TypeToggle
          value={discount.type}
          onChange={(type) => setOrderDiscount({ type, value: discount.value })}
        />
        <Input className="flex-1">
          <InputField
            inputMode="numeric"
            keyboardType="number-pad"
            placeholder="0"
            accessibilityLabel="Nilai diskon order"
            value={discount.value === 0 ? '' : String(discount.value)}
            onChangeText={(text) =>
              setOrderDiscount({ type: discount.type, value: parseAmount(text) })
            }
          />
        </Input>
      </View>

      <OrderIssues />
    </View>
  );
}
