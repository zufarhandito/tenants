import { View } from 'react-native';

import { CartPanel } from '@/modules/order/components/cart-panel';
import { OrderToolbar } from '@/modules/order/components/order-toolbar';
import { ProductGrid } from '@/modules/order/components/product-grid';
import { ProductModal } from '@/modules/order/components/product-modal';

/**
 * Layout only. The screen reads no atoms at all, so it renders once and every
 * subsequent update lands on whichever leaf actually subscribes to it.
 */
export default function OrderScreen() {
  return (
    <View className="flex-1 flex-row">
      <View className="flex-1">
        <OrderToolbar />
        <ProductGrid />
      </View>

      <CartPanel />

      <ProductModal />
    </View>
  );
}
