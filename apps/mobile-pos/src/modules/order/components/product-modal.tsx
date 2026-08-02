import { useAtomValue, useSetAtom } from 'jotai';
import { Minus, Plus, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { formatRupiah, stepFor } from '@/data/products';
import {
  closeDetailAtom,
  detailLineAtom,
  detailProductAtom,
  submitDetailAtom,
} from '../state/order-atoms';
import { lineDiscount, roundQty, type Discount } from '../utils/order-utils';

/**
 * This dialog is deliberately styled with inline styles rather than className.
 * Any styled component rendered here crashes inside react-native-css
 * (`path.split` on an undefined nativeStyleMapping entry) — see AGENTS.md.
 * Values mirror the light-theme tokens in src/global.css.
 */
const C = {
  card: '#FFFFFF',
  foreground: '#0A0A0A',
  muted: '#737373',
  border: '#E5E5E5',
  secondary: '#F5F5F5',
  destructive: '#E7000B',
  primary: '#171717',
  primaryForeground: '#FAFAFA',
};

/** Accepts id-ID comma decimals as well as dots. */
function parseQty(text: string): number {
  const value = Number(text.replace(',', '.'));
  return Number.isFinite(value) ? value : 0;
}

export function ProductModal() {
  /** Which product the dialog is for — `null` keeps the dialog closed. */
  const product = useAtomValue(detailProductAtom);
  /** Existing basket line, when editing rather than adding. */
  const existingLine = useAtomValue(detailLineAtom);
  const onClose = useSetAtom(closeDetailAtom);
  const onSubmit = useSetAtom(submitDetailAtom);

  // Draft form state stays local: it is scratch input that only matters while
  // the dialog is open, and is discarded on cancel.
  const [qtyText, setQtyText] = useState('1');
  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountType, setDiscountType] = useState<Discount['type']>('amount');
  const [discountText, setDiscountText] = useState('');

  // Re-seed whenever a different product is opened.
  useEffect(() => {
    if (!product) return;
    const qty = existingLine?.qty ?? (product.unit === 'kg' ? stepFor('kg') : 1);
    setQtyText(String(qty).replace('.', ','));
    setDiscountOpen(Boolean(existingLine?.discount));
    setDiscountType(existingLine?.discount?.type ?? 'amount');
    setDiscountText(
      existingLine?.discount ? String(existingLine.discount.value) : ''
    );
  }, [product, existingLine]);

  if (!product) return null;

  const step = stepFor(product.unit);
  const qty = roundQty(parseQty(qtyText));
  const discountValue = Number(discountText.replace(',', '.')) || 0;
  const discount: Discount | undefined =
    discountOpen && discountValue > 0
      ? { type: discountType, value: discountValue }
      : undefined;

  const gross = Math.round(product.price * qty);
  const potongan = lineDiscount({
    productId: product.id,
    name: product.name,
    unitPrice: product.price,
    unit: product.unit,
    qty,
    discount,
  });
  const valid = qty > 0;

  const nudge = (delta: number) =>
    setQtyText(String(Math.max(roundQty(qty + delta), 0)).replace('.', ','));

  const stepperStyle = {
    height: 44,
    width: 44,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.border,
  };

  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 50,
      }}>
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 24,
          backgroundColor: 'rgba(0,0,0,0.5)',
        }}>
        {/* Becoming the touch responder stops taps reaching the backdrop. */}
        <View
          onStartShouldSetResponder={() => true}
          style={{
            width: 400,
            maxWidth: '100%',
            borderRadius: 12,
            borderWidth: 1,
            borderColor: C.border,
            backgroundColor: C.card,
            padding: 20,
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: C.foreground }}>
                {product.name}
              </Text>
              <Text style={{ fontSize: 12, color: C.muted }}>
                {formatRupiah(product.price)} / {product.unit} · Stok{' '}
                {product.stock} {product.unit}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup"
              onPress={onClose}
              style={{ padding: 4, borderRadius: 4 }}>
              <X size={18} color={C.muted} />
            </Pressable>
          </View>

          <View style={{ height: 1, backgroundColor: C.border, marginVertical: 16 }} />

          <Text
            style={{
              fontSize: 14,
              fontWeight: '500',
              color: C.foreground,
              marginBottom: 8,
            }}>
            Jumlah ({product.unit})
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kurangi jumlah"
              onPress={() => nudge(-step)}
              style={stepperStyle}>
              <Minus size={18} color={C.foreground} />
            </Pressable>

            <TextInput
              autoFocus
              selectTextOnFocus
              inputMode={product.unit === 'kg' ? 'decimal' : 'numeric'}
              keyboardType={product.unit === 'kg' ? 'decimal-pad' : 'number-pad'}
              value={qtyText}
              onChangeText={setQtyText}
              onSubmitEditing={() => valid && onSubmit(qty, discount)}
              style={{
                flex: 1,
                height: 44,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: C.border,
                paddingHorizontal: 12,
                textAlign: 'center',
                color: C.foreground,
              }}
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tambah jumlah"
              onPress={() => nudge(step)}
              style={stepperStyle}>
              <Plus size={18} color={C.foreground} />
            </Pressable>
          </View>

          {discountOpen ? (
            <View style={{ marginTop: 16, gap: 8 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: C.foreground }}>
                  Diskon
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: C.border,
                    overflow: 'hidden',
                  }}>
                  {(['amount', 'percent'] as const).map((type) => (
                    <Pressable
                      key={type}
                      accessibilityRole="button"
                      onPress={() => setDiscountType(type)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        backgroundColor:
                          discountType === type ? C.secondary : 'transparent',
                      }}>
                      <Text
                        style={{
                          fontSize: 12,
                          color: discountType === type ? C.foreground : C.muted,
                          fontWeight: discountType === type ? '500' : '400',
                        }}>
                        {type === 'amount' ? 'Rp' : '%'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <TextInput
                inputMode="numeric"
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={C.muted}
                value={discountText}
                onChangeText={setDiscountText}
                style={{
                  height: 44,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: C.border,
                  paddingHorizontal: 12,
                  color: C.foreground,
                }}
              />
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setDiscountOpen(true)}
              style={{
                marginTop: 16,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                alignSelf: 'flex-start',
                paddingHorizontal: 8,
                paddingVertical: 6,
                borderRadius: 8,
              }}>
              <Plus size={14} color={C.muted} />
              <Text style={{ fontSize: 14, color: C.muted }}>Tambah diskon</Text>
            </Pressable>
          )}

          <View style={{ height: 1, backgroundColor: C.border, marginVertical: 16 }} />

          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 14, color: C.muted }}>Subtotal</Text>
              <Text style={{ fontSize: 14, color: C.foreground }}>
                {formatRupiah(gross)}
              </Text>
            </View>
            {potongan > 0 ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 14, color: C.muted }}>Diskon</Text>
                <Text style={{ fontSize: 14, color: C.destructive }}>
                  −{formatRupiah(potongan)}
                </Text>
              </View>
            ) : null}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}>
              <Text style={{ fontWeight: '500', color: C.foreground }}>Total</Text>
              <Text style={{ fontSize: 20, fontWeight: '700', color: C.foreground }}>
                {formatRupiah(gross - potongan)}
              </Text>
            </View>
          </View>

          <View style={{ marginTop: 20, flexDirection: 'row', gap: 12 }}>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={{
                flex: 1,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 8,
                borderWidth: 1,
                borderColor: C.border,
              }}>
              <Text style={{ color: C.foreground, fontWeight: '500' }}>Batal</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={!valid}
              onPress={() => onSubmit(qty, discount)}
              style={{
                flex: 1,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 8,
                backgroundColor: C.primary,
                opacity: valid ? 1 : 0.4,
              }}>
              <Text style={{ color: C.primaryForeground, fontWeight: '500' }}>
                {existingLine ? 'Simpan' : 'Tambah'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Pressable>
    </View>
  );
}
