import { useAtomValue, useSetAtom } from 'jotai';
import { ShoppingCart, Trash2 } from 'lucide-react-native';
import { memo } from 'react';
import { ScrollView, View } from 'react-native';

import { Button, ButtonText } from '@/components/ui/button';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import {
  calculatedLineAtomFamily,
  clearOrderAtom,
  editLineAtom,
  isOrderEmptyAtom,
  isOrderValidAtom,
  orderLineIdsAtom,
  orderTotalsAtom,
  removeLineAtom,
  setLineQtyAtom,
} from '../state/order-atoms';
import { OrderDiscountControl } from './order-discount';
import { SalesOrderLineRow } from './sales-order-line-row';
import { SalesOrderSummary } from './sales-order-summary';

/**
 * Reads its own calculated line by id and hands it to the shared row. Untouched
 * lines keep their identity through a basket update, so changing one quantity
 * re-renders one row.
 */
const CartRow = memo(function CartRow({ productId }: { productId: string }) {
  const line = useAtomValue(calculatedLineAtomFamily(productId));
  const setLineQty = useSetAtom(setLineQtyAtom);
  const removeLine = useSetAtom(removeLineAtom);
  const editLine = useSetAtom(editLineAtom);

  if (!line) return null;

  return (
    <SalesOrderLineRow
      line={line}
      onPress={() => editLine(line)}
      onRemove={() => removeLine(line.id)}
      onStep={(delta) => setLineQty(line.id, line.qty + delta)}
    />
  );
});

/** The only part that watches the money, so a quantity tap stops here. */
function CartSummary() {
  const totals = useAtomValue(orderTotalsAtom);

  return (
    <SalesOrderSummary totals={totals}>
      <OrderDiscountControl />
    </SalesOrderSummary>
  );
}

/** Blocked while any line or the order discount is invalid. */
function PayButton({ onPay }: { onPay: () => void }) {
  const empty = useAtomValue(isOrderEmptyAtom);
  const valid = useAtomValue(isOrderValidAtom);

  return (
    <Button
      size="lg"
      isDisabled={empty || !valid}
      onPress={onPay}
      className="mt-2 w-full">
      <ButtonText>Bayar</ButtonText>
    </Button>
  );
}

/**
 * `onPay` arrives as a prop rather than the panel reaching for the payment
 * module's atom: a module may reuse another's components, never its state —
 * see `src/modules/README.md`. The screen owns the wiring between the two.
 */
export function CartPanel({ onPay }: { onPay: () => void }) {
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
        <PayButton onPay={onPay} />
      </View>
    </View>
  );
}
