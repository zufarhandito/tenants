import { View } from 'react-native';

import { Badge, BadgeText } from '@/components/ui/badge';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { formatQty, formatRupiah, type Product } from '@/data/products';

type ProductCardProps = {
  product: Product;
  /** Quantity already in the basket, if any. */
  inCart?: number;
  /** Measured by the grid so rows fill their row exactly. */
  width?: number;
  onPress: (product: Product) => void;
  onLongPress: (product: Product) => void;
};

export function ProductCard({
  product,
  inCart,
  width,
  onPress,
  onLongPress,
}: ProductCardProps) {
  const soldOut = product.stock === 0;

  return (
    <Pressable
      disabled={soldOut}
      onPress={() => onPress(product)}
      onLongPress={() => onLongPress(product)}
      accessibilityRole="button"
      accessibilityLabel={product.name}
      style={width ? { width } : undefined}
      className={`gap-3 rounded-xl border bg-card p-3 active:bg-secondary ${
        inCart ? 'border-foreground' : 'border-border'
      } ${soldOut ? 'opacity-50' : ''}`}>
      <View className="h-20 items-center justify-center rounded-lg bg-secondary">
        <Text size="xs" className="text-muted-foreground">
          {product.category}
        </Text>
        {inCart ? (
          <View className="absolute right-1 top-1 h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5">
            <Text size="xs" className="font-semibold text-primary-foreground">
              {formatQty(inCart, product.unit)}
            </Text>
          </View>
        ) : null}
      </View>

      <View className="gap-1">
        <Text size="sm" numberOfLines={2} className="font-medium text-foreground">
          {product.name}
        </Text>
        <Text size="sm" className="font-semibold text-foreground">
          {formatRupiah(product.price)}
          <Text size="xs" className="text-muted-foreground">
            {product.unit === 'kg' ? ' /kg' : ''}
          </Text>
        </Text>
      </View>

      <Badge
        variant={soldOut ? 'destructive' : 'secondary'}
        className="self-start">
        <BadgeText>
          {soldOut ? 'Habis' : `Stok ${product.stock} ${product.unit}`}
        </BadgeText>
      </Badge>
    </Pressable>
  );
}
