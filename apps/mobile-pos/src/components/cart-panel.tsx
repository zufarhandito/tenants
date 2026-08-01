import { Minus, Plus, ShoppingCart, Trash2, X } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

import { Button, ButtonText } from '@/components/ui/button';
import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { formatQty, formatRupiah, stepFor } from '@/data/products';
import {
  cartTotals,
  lineDiscount,
  lineGross,
  type CartLine,
} from '@/lib/cart';

type CartPanelProps = {
  lines: CartLine[];
  onChangeQty: (productId: string, qty: number) => void;
  onRemove: (productId: string) => void;
  onClear: () => void;
  onEditLine: (line: CartLine) => void;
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

function CartRow({
  line,
  onChangeQty,
  onRemove,
  onEditLine,
}: {
  line: CartLine;
  onChangeQty: (productId: string, qty: number) => void;
  onRemove: (productId: string) => void;
  onEditLine: (line: CartLine) => void;
}) {
  const step = stepFor(line.unit);
  const discount = lineDiscount(line);

  return (
    <Pressable
      onPress={() => onEditLine(line)}
      className="gap-2 px-4 py-3 active:bg-secondary">
      <View className="flex-row items-start gap-2">
        <Text size="sm" className="flex-1 font-medium text-foreground">
          {line.name}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Hapus ${line.name}`}
          onPress={() => onRemove(line.productId)}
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
          onPress={() => onChangeQty(line.productId, line.qty - step)}
        />
        <Text size="sm" className="min-w-12 text-center text-foreground">
          {formatQty(line.qty, line.unit)}
        </Text>
        <StepperButton
          icon={Plus}
          label={`Tambah ${line.name}`}
          onPress={() => onChangeQty(line.productId, line.qty + step)}
        />
      </View>
    </Pressable>
  );
}

export function CartPanel({
  lines,
  onChangeQty,
  onRemove,
  onClear,
  onEditLine,
}: CartPanelProps) {
  const totals = cartTotals(lines);
  const empty = lines.length === 0;

  return (
    <View className="w-72 border-l border-border bg-card xl:w-[340px]">
      <View className="flex-row items-center justify-between px-4 py-4">
        <View>
          <Heading size="sm" className="text-foreground">
            Keranjang
          </Heading>
          <Text size="xs" className="text-muted-foreground">
            {totals.itemCount} item
          </Text>
        </View>
        {empty ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kosongkan keranjang"
            onPress={onClear}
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
          {lines.map((line, index) => (
            <View key={line.productId}>
              {index === 0 ? null : <Divider className="bg-border" />}
              <CartRow
                line={line}
                onChangeQty={onChangeQty}
                onRemove={onRemove}
                onEditLine={onEditLine}
              />
            </View>
          ))}
        </ScrollView>
      )}

      <Divider className="bg-border" />

      <View className="gap-2 p-4">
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

        <Button size="lg" isDisabled={empty} className="mt-2 w-full">
          <ButtonText>Bayar</ButtonText>
        </Button>
      </View>
    </View>
  );
}
