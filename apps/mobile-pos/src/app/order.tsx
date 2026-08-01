import { Search } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { CartPanel } from '@/components/cart-panel';
import { ProductCard } from '@/components/product-card';
import { ProductModal } from '@/components/product-modal';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Input, InputField, InputSlot } from '@/components/ui/input';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import {
  CATEGORIES,
  PRODUCTS,
  type Product,
  type ProductCategory,
} from '@/data/products';
import {
  addLine,
  removeLine,
  setLineDiscount,
  setLineQty,
  type CartLine,
  type Discount,
} from '@/lib/cart';

type Filter = ProductCategory | 'Semua';
const FILTERS: Filter[] = ['Semua', ...CATEGORIES];

/** Matches the `gap-4` between cards. */
const GRID_GAP = 16;
/** Cards never get narrower than this; it sets how many columns fit. */
const MIN_CARD_WIDTH = 200;

export default function OrderScreen() {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('Semua');
  const [detail, setDetail] = useState<Product | null>(null);
  const [gridWidth, setGridWidth] = useState(0);

  // Cards are sized from the measured grid width so each row fills exactly,
  // instead of a fixed width that leaves a dead column on the right.
  const columns = Math.max(
    1,
    Math.floor((gridWidth + GRID_GAP) / (MIN_CARD_WIDTH + GRID_GAP))
  );
  const cardWidth =
    gridWidth > 0
      ? (gridWidth - GRID_GAP * (columns - 1)) / columns
      : undefined;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return PRODUCTS.filter((product) => {
      const matchesFilter = filter === 'Semua' || product.category === filter;
      const matchesQuery =
        needle === '' ||
        product.name.toLowerCase().includes(needle) ||
        product.barcode.includes(needle);
      return matchesFilter && matchesQuery;
    });
  }, [query, filter]);

  const existingLine = detail
    ? lines.find((line) => line.productId === detail.id)
    : undefined;

  // Tap adds straight to the basket; the modal is for quantity and discounts.
  const quickAdd = (product: Product) =>
    setLines((prev) => addLine(prev, product, product.unit === 'kg' ? 0.25 : 1));

  const submitDetail = (qty: number, discount: Discount | undefined) => {
    if (!detail) return;
    setLines((prev) => {
      const withLine = prev.some((line) => line.productId === detail.id)
        ? setLineQty(prev, detail.id, qty)
        : addLine(prev, detail, qty);
      return setLineDiscount(withLine, detail.id, discount);
    });
    setDetail(null);
  };

  return (
    <View className="flex-1 flex-row">
      <View className="flex-1">
        <View className="gap-4 px-5 pb-3 pt-5">
          <View className="flex-row flex-wrap items-end justify-between gap-4">
            <View className="gap-1">
              <Heading size="xl" className="text-foreground">
                Order
              </Heading>
              <Text size="sm" className="text-muted-foreground">
                {visible.length} dari {PRODUCTS.length} produk
              </Text>
            </View>

            {/* Flexible rather than fixed, so it can't overflow the cart panel. */}
            <Input className="min-w-48 max-w-80 flex-1">
              {/* Plain Icon rather than InputIcon: InputIcon crashes inside
                  react-native-css when given an `as` component. */}
              <InputSlot className="pl-3">
                <Icon as={Search} size="sm" className="text-muted-foreground" />
              </InputSlot>
              <InputField
                placeholder="Cari nama produk atau barcode"
                value={query}
                onChangeText={setQuery}
              />
            </Input>
          </View>

          <View className="flex-row flex-wrap gap-2">
            {FILTERS.map((item) => {
              const active = item === filter;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="button"
                  onPress={() => setFilter(item)}
                  className={`rounded-full border px-3 py-1.5 ${
                    active
                      ? 'border-foreground bg-secondary'
                      : 'border-border bg-transparent'
                  }`}>
                  <Text
                    size="xs"
                    className={
                      active
                        ? 'font-medium text-foreground'
                        : 'text-muted-foreground'
                    }>
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <ScrollView className="flex-1">
          {visible.length === 0 ? (
            <View className="items-center gap-2 px-5 py-16">
              <Text className="text-foreground">Produk tidak ditemukan</Text>
              <Text size="sm" className="text-muted-foreground">
                Coba kata kunci atau kategori lain
              </Text>
            </View>
          ) : (
            <View className="px-5 pb-8">
              <View
                onLayout={(event) =>
                  setGridWidth(event.nativeEvent.layout.width)
                }
                className="flex-row flex-wrap gap-4">
                {visible.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    width={cardWidth}
                    inCart={
                      lines.find((line) => line.productId === product.id)?.qty
                    }
                    onPress={quickAdd}
                    onLongPress={setDetail}
                  />
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      </View>

      <CartPanel
        lines={lines}
        onChangeQty={(productId, qty) =>
          setLines((prev) => setLineQty(prev, productId, qty))
        }
        onRemove={(productId) =>
          setLines((prev) => removeLine(prev, productId))
        }
        onClear={() => setLines([])}
        onEditLine={(line) =>
          setDetail(PRODUCTS.find((p) => p.id === line.productId) ?? null)
        }
      />

      <ProductModal
        product={detail}
        existingLine={existingLine}
        onClose={() => setDetail(null)}
        onSubmit={submitDetail}
      />
    </View>
  );
}
