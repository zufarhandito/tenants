import { Minus, Plus, X } from 'lucide-react-native';
import { memo } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { formatQty, formatRupiah, stepFor } from '@/data/products';
import { describeDiscount, type CalculatedSalesOrderItem } from '../utils/sales-order';

type SalesOrderLineRowProps = {
  line: CalculatedSalesOrderItem;
  /** Opening the row for editing. Omit to render it flat. */
  onPress?: () => void;
  /** Omit to hide the remove button — a delivery order past packing has none. */
  onRemove?: () => void;
  /** Called with one unit step, signed. Omit to hide the stepper. */
  onStep?: (delta: number) => void;
};

function StepperButton({
  icon,
  onPress,
  label,
}: {
  icon: typeof Plus;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="h-8 w-8 items-center justify-center rounded-md border border-border active:bg-secondary">
      <Icon as={icon} size="sm" className="text-foreground" />
    </Pressable>
  );
}

/**
 * One line of a sales order, wherever it is shown — the cashier's basket or a
 * delivery order. Purely presentational: it takes a line the calculation
 * service already priced and renders it, so both tabs show the same money the
 * same way and neither can drift into arithmetic of its own.
 *
 * Which controls appear is decided by which handlers are passed, which is how
 * the delivery tab locks a line once the courier has left.
 */
export const SalesOrderLineRow = memo(function SalesOrderLineRow({
  line,
  onPress,
  onRemove,
  onStep,
}: SalesOrderLineRowProps) {
  const step = stepFor(line.unit);

  const body = (
    <>
      <View className="flex-row items-start gap-2">
        <Text size="sm" className="flex-1 font-medium text-foreground">
          {line.productName}
        </Text>
        {onRemove ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Hapus ${line.productName}`}
            onPress={onRemove}
            className="rounded p-1 active:bg-secondary">
            <Icon as={X} size="xs" className="text-muted-foreground" />
          </Pressable>
        ) : null}
      </View>

      <View className="flex-row items-center justify-between">
        <Text size="xs" className="text-muted-foreground">
          {formatRupiah(line.unitPrice)}
          {line.unit === 'kg' ? '/kg' : ''} × {formatQty(line.qty, line.unit)}
        </Text>
        <Text size="sm" className="font-semibold text-foreground">
          {formatRupiah(line.gross)}
        </Text>
      </View>

      {line.discount ? (
        <>
          <View className="flex-row items-center justify-between">
            <Text size="xs" className="text-muted-foreground">
              ↳ Diskon {describeDiscount(line.discount)}
            </Text>
            <Text size="xs" className="font-medium text-destructive">
              −{formatRupiah(line.discountAmount)}
            </Text>
          </View>
          <View className="flex-row items-center justify-between">
            <Text size="xs" className="text-muted-foreground">
              Subtotal
            </Text>
            <Text size="sm" className="font-semibold text-foreground">
              {formatRupiah(line.subtotal)}
            </Text>
          </View>
        </>
      ) : null}

      {onStep ? (
        <View className="flex-row items-center gap-2">
          <StepperButton
            icon={Minus}
            label={`Kurangi ${line.productName}`}
            onPress={() => onStep(-step)}
          />
          <Text size="sm" className="min-w-12 text-center text-foreground">
            {formatQty(line.qty, line.unit)}
          </Text>
          <StepperButton
            icon={Plus}
            label={`Tambah ${line.productName}`}
            onPress={() => onStep(step)}
          />
        </View>
      ) : null}

      {line.issues.map((issue) => (
        <Text key={issue.code} size="xs" className="text-destructive">
          {issue.message}
        </Text>
      ))}
    </>
  );

  if (!onPress) return <View className="gap-2 px-4 py-3">{body}</View>;

  return (
    <Pressable onPress={onPress} className="gap-2 px-4 py-3 active:bg-secondary">
      {body}
    </Pressable>
  );
});
