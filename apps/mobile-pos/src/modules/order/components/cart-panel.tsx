import { useAtomValue, useSetAtom } from 'jotai';
import { Minus, Plus, ShoppingCart, Trash2, X } from 'lucide-react-native';
import { memo } from 'react';
import { ScrollView, View } from 'react-native';

import { Button, ButtonText } from '@/components/ui/button';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { formatQty, formatRupiah, stepFor } from '@/data/products';
import {
  clearOrderAtom,
  editLineAtom,
  isOrderEmptyAtom,
  lineAtomFamily,
  orderLineIdsAtom,
  orderTotalsAtom,
  removeLineAtom,
  setLineQtyAtom,
} from '../state/order-atoms';
import { lineDiscount, lineGross } from '../utils/order-utils';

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
 * Reads its own line by id. Untouched lines keep their object identity through
 * a basket update, so changing one quantity re-renders one row.
 */
const CartRow = memo(function CartRow({ productId }: { productId: string }) {
  const line = useAtomValue(lineAtomFamily(productId));
  const setLineQty = useSetAtom(setLineQtyAtom);
  const removeLine = useSetAtom(removeLineAtom);
  const editLine = useSetAtom(editLineAtom);

  if (!line) return null;

  const step = stepFor(line.unit);
  const discount = lineDiscount(line);

  return (
    <Pressable
      onPress={() => editLine(line)}
      className="gap-2 px-4 py-3 active:bg-secondary">
      <View className="flex-row items-start gap-2">
        <Text size="sm" className="flex-1 font-medium text-foreground">
          {line.name}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Hapus ${line.name}`}
          onPress={() => removeLine(line.productId)}
          className="rounded p-1 active:bg-secondary">
          <Icon as={X} size="xs" className="text-muted-foreground" />
        </Pressable>
      </View>

      <View className="flex-row items-center justify-between">
        <Text size="xs" className="text-muted-foreground">
          {formatRupiah(line.unitPrice)}
          {line.unit === 'kg' ? '/kg' : ''} × {formatQty(line.qty, line.unit)}
        </Text>
        <Text size="sm" className="font-semibold text-foreground">
          {formatRupiah(lineGross(line))}
        </Text>
      </View>

      {discount > 0 ? (
        <View className="flex-row items-center justify-between">
          <Text size="xs" className="text-muted-foreground">
            ↳ Diskon
            {line.discount?.type === 'percent'
              ? ` ${line.discount.value}%`
              : ''}
          </Text>
          <Text size="xs" className="font-medium text-destructive">
            −{formatRupiah(discount)}
          </Text>
        </View>
      ) : null}

      <View className="flex-row items-center gap-2">
        <StepperButton
          icon={Minus}
          label={`Kurangi ${line.name}`}
          onPress={() => setLineQty(line.productId, line.qty - step)}
        />
        <Text size="sm" className="min-w-12 text-center text-foreground">
          {formatQty(line.qty, line.unit)}
        </Text>
        <StepperButton
          icon={Plus}
          label={`Tambah ${line.name}`}
          onPress={() => setLineQty(line.productId, line.qty + step)}
        />
      </View>
    </Pressable>
  );
});

/** The only part that watches the money, so a quantity tap stops here. */
function CartSummary() {
  const totals = useAtomValue(orderTotalsAtom);

  return (
    <>
      <View className="flex-row justify-between">
        <Text size="sm" className="text-muted-foreground">
          Subtotal
        </Text>
        <Text size="sm" className="text-foreground">
          {formatRupiah(totals.subtotal)}
        </Text>
      </View>

      {totals.discountTotal > 0 ? (
        <View className="flex-row justify-between">
          <Text size="sm" className="text-muted-foreground">
            Diskon
          </Text>
          <Text size="sm" className="text-destructive">
            −{formatRupiah(totals.discountTotal)}
          </Text>
        </View>
      ) : null}

      <Divider className="my-1 bg-border" />

      <View className="flex-row items-center justify-between">
        <Text className="font-medium text-foreground">Total</Text>
        <Heading size="lg" className="text-foreground">
          {formatRupiah(totals.total)}
        </Heading>
      </View>
    </>
  );
}

export function CartPanel() {
  const lineIds = useAtomValue(orderLineIdsAtom);
  const empty = useAtomValue(isOrderEmptyAtom);
  const clearOrder = useSetAtom(clearOrderAtom);

  return (
    <View className="w-72 border-l border-border bg-card xl:w-[340px]">
      <View className="flex-row items-center justify-between px-4 py-4">
        <View>
          <Heading size="sm" className="text-foreground">
            Keranjang
          </Heading>
          <Text size="xs" className="text-muted-foreground">
            {lineIds.length} item
          </Text>
        </View>
        {empty ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kosongkan keranjang"
            onPress={clearOrder}
            className="flex-row items-center gap-1.5 rounded-md px-2 py-1.5 active:bg-secondary">
            <Icon as={Trash2} size="xs" className="text-muted-foreground" />
            <Text size="xs" className="text-muted-foreground">
              Kosongkan
            </Text>
          </Pressable>
        )}
      </View>

      <Divider className="bg-border" />

      {empty ? (
        <View className="flex-1 items-center justify-center gap-3 px-8">
          <Icon as={ShoppingCart} size="xl" className="text-muted-foreground" />
          <Text size="sm" className="text-center text-muted-foreground">
            Keranjang masih kosong
          </Text>
          <Text size="xs" className="text-center text-muted-foreground">
            Pilih produk untuk menambahkan ke keranjang
          </Text>
        </View>
      ) : (
        <ScrollView className="flex-1">
          {lineIds.map((productId, index) => (
            <View key={productId}>
              {index === 0 ? null : <Divider className="bg-border" />}
              <CartRow productId={productId} />
            </View>
          ))}
        </ScrollView>
      )}

      <Divider className="bg-border" />

      <View className="gap-2 p-4">
        <CartSummary />

        <Button size="lg" isDisabled={empty} className="mt-2 w-full">
          <ButtonText>Bayar</ButtonText>
        </Button>
      </View>
    </View>
  );
}
