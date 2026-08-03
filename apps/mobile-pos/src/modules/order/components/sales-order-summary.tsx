import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { formatRupiah } from '@/data/products';
import type { OrderAdjustment, SalesOrderTotals } from '../utils/sales-order';

/**
 * One order-level adjustment. Charges read plain, discounts read as a red
 * deduction, and the label comes from the pipeline stage that produced it.
 *
 * An adjustment carrying `informationalAmount` is money already inside the
 * total — tax on tax-inclusive prices. It is shown greyed, because the row is
 * a disclosure and the total below it does not move.
 */
function AdjustmentRow({ adjustment }: { adjustment: OrderAdjustment }) {
  const informational = adjustment.informationalAmount !== undefined;
  const amount = informational
    ? (adjustment.informationalAmount ?? 0)
    : adjustment.amount;
  const deduction = !informational && amount < 0;

  return (
    <View className="flex-row justify-between">
      <Text size="sm" className="text-muted-foreground">
        {adjustment.label}
      </Text>
      <Text
        size="sm"
        className={
          deduction
            ? 'text-destructive'
            : informational
              ? 'text-muted-foreground'
              : 'text-foreground'
        }>
        {deduction ? '−' : ''}
        {formatRupiah(Math.abs(amount))}
      </Text>
    </View>
  );
}

/**
 * The money block, shared by the cashier basket and a delivery order.
 *
 * It walks `totals.adjustments` rather than naming order discount and ongkir
 * itself, so a stage added to the calculation pipeline — service charge, tax,
 * an ongkir voucher — shows up here without this file changing. `children` is
 * where a screen puts the inputs that edit those adjustments.
 */
export function SalesOrderSummary({
  totals,
  children,
}: {
  totals: SalesOrderTotals;
  children?: ReactNode;
}) {
  return (
    <>
      {totals.lineDiscountTotal > 0 ? (
        <>
          <View className="flex-row justify-between">
            <Text size="sm" className="text-muted-foreground">
              Total item
            </Text>
            <Text size="sm" className="text-foreground">
              {formatRupiah(totals.grossTotal)}
            </Text>
          </View>
          <View className="flex-row justify-between">
            <Text size="sm" className="text-muted-foreground">
              Diskon item
            </Text>
            <Text size="sm" className="text-destructive">
              −{formatRupiah(totals.lineDiscountTotal)}
            </Text>
          </View>
        </>
      ) : null}

      <View className="flex-row justify-between">
        <Text size="sm" className="text-muted-foreground">
          Subtotal
        </Text>
        <Text size="sm" className="font-medium text-foreground">
          {formatRupiah(totals.subtotal)}
        </Text>
      </View>

      {totals.adjustments.map((adjustment) => (
        <AdjustmentRow key={adjustment.kind} adjustment={adjustment} />
      ))}

      {children}

      <Divider className="my-1 bg-border" />

      <View className="flex-row items-center justify-between">
        <Text className="font-medium text-foreground">Total</Text>
        <Heading size="lg" className="text-foreground">
          {formatRupiah(totals.grandTotal)}
        </Heading>
      </View>
    </>
  );
}
