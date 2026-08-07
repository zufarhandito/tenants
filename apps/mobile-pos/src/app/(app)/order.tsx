import { useSetAtom } from 'jotai';
import { View } from 'react-native';

import { CartPanel } from '@/modules/order/components/cart-panel';
import { OrderToolbar } from '@/modules/order/components/order-toolbar';
import { ProductGrid } from '@/modules/order/components/product-grid';
import { ProductModal } from '@/modules/order/components/product-modal';
import { PaymentModal } from '@/modules/payment/components/payment-modal';
import { openPaymentSheetAtom } from '@/modules/payment/state/payment-ui-atoms';

/**
 * Layout, plus the one wire between the two modules on it: the basket's Bayar
 * button opens the payment dialog. `useSetAtom` does not subscribe, so the
 * screen still reads no atoms — it renders once and every subsequent update
 * lands on whichever leaf actually watches for it.
 */
export default function OrderScreen() {
  const openPaymentSheet = useSetAtom(openPaymentSheetAtom);

  return (
    <View className="flex-1 flex-row">
      <View className="flex-1">
        <OrderToolbar />
        <ProductGrid />
      </View>

      <CartPanel onPay={openPaymentSheet} />

      <ProductModal />
      <PaymentModal />
    </View>
  );
}
