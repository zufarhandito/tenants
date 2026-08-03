import { useAtomValue } from 'jotai';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { visibleProductsAtom } from '../state/order-atoms';
import { ProductCard } from './product-card';

/** Matches the `gap-4` between cards. */
const GRID_GAP = 16;
/** Cards never get narrower than this; it sets how many columns fit. */
const MIN_CARD_WIDTH = 200;

/**
 * Owns the measured grid width. Keeping it here rather than on the screen means
 * a layout pass re-renders the grid only, not the toolbar or the cart.
 */
export function ProductGrid() {
  const visible = useAtomValue(visibleProductsAtom);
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

  return (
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
            onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}
            className="flex-row flex-wrap gap-4">
            {visible.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                width={cardWidth}
              />
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}
