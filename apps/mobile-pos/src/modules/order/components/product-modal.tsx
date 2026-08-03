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
import {
  draftFromLine,
  draftFromProduct,
  lineFromProduct,
  roundQty,
  type LineDraft,
} from '../utils/order-utils';
import {
  calculateSalesOrderItem,
  DISCOUNT_TYPES,
  type Discount,
  type DiscountType,
} from '../utils/sales-order';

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

/** Rupiah amounts and whole percents are digits only. */
function parseAmount(text: string): number {
  const digits = text.replace(/[^0-9]/g, '');
  return digits === '' ? 0 : Number(digits);
}

function typeLabel(type: DiscountType): string {
  return type === 'PERCENTAGE' ? '%' : 'Rp';
}

export function ProductModal() {
  /** Which product the dialog is for — `null` keeps the dialog closed. */
  const product = useAtomValue(detailProductAtom);
  /** Existing basket line, when editing rather than adding. */
  const existingLine = useAtomValue(detailLineAtom);
  const onClose = useSetAtom(closeDetailAtom);
  const onSubmit = useSetAtom(submitDetailAtom);

  // Draft form state stays local: it is scratch input that only matters while
  // the dialog is open, and is discarded on cancel. Nothing derived is kept
  // here — the numbers below all come from the calculation service.
  const [qtyText, setQtyText] = useState('1');
  const [priceText, setPriceText] = useState('0');
  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountType, setDiscountType] = useState<DiscountType>('FIXED');
  const [discountText, setDiscountText] = useState('');

  // Re-seed whenever a different product is opened: from the existing line when
  // editing, otherwise from the product itself.
  useEffect(() => {
    if (!product) return;
    const seed = existingLine
      ? draftFromLine(existingLine)
      : draftFromProduct(product);
    setQtyText(String(seed.qty).replace('.', ','));
    setPriceText(String(seed.unitPrice));
    setDiscountOpen(Boolean(seed.discount));
    setDiscountType(seed.discount?.type ?? 'FIXED');
    setDiscountText(seed.discount ? String(seed.discount.value) : '');
  }, [product, existingLine]);

  if (!product) return null;

  const step = stepFor(product.unit);
  const discountValue = parseAmount(discountText);
  // An open-but-empty discount field is no discount, so a line never carries a
  // zero one into the basket.
  const discount: Discount | undefined =
    discountOpen && discountValue > 0
      ? { type: discountType, value: discountValue }
      : undefined;

  const draft: LineDraft = {
    qty: roundQty(parseQty(qtyText)),
    unitPrice: parseAmount(priceText),
    discount,
  };

  // The same function the basket uses, so the preview here and the row it
  // becomes can never disagree.
  const preview = calculateSalesOrderItem(lineFromProduct(product, draft));
  const valid = preview.issues.length === 0;

  const nudge = (delta: number) =>
    setQtyText(String(Math.max(roundQty(draft.qty + delta), 0)).replace('.', ','));

  const save = () => {
    if (!valid) return;
    onSubmit(draft);
  };

  const stepperStyle = {
    height: 44,
    width: 44,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.border,
  };

  const fieldStyle = {
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 12,
    color: C.foreground,
  };

  const labelStyle = {
    fontSize: 14,
    fontWeight: '500' as const,
    color: C.foreground,
    marginBottom: 8,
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

          <Text style={labelStyle}>Jumlah ({product.unit})</Text>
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
              onSubmitEditing={save}
              style={{ ...fieldStyle, flex: 1, textAlign: 'center' }}
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tambah jumlah"
              onPress={() => nudge(step)}
              style={stepperStyle}>
              <Plus size={18} color={C.foreground} />
            </Pressable>
          </View>

          <Text style={{ ...labelStyle, marginTop: 16 }}>
            Harga satuan (Rp / {product.unit})
          </Text>
          <TextInput
            inputMode="numeric"
            keyboardType="number-pad"
            accessibilityLabel="Harga satuan"
            value={priceText}
            onChangeText={setPriceText}
            onSubmitEditing={save}
            style={fieldStyle}
          />

          {discountOpen ? (
            <View style={{ marginTop: 16, gap: 8 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: C.foreground }}>
                  Diskon item
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: C.border,
                    overflow: 'hidden',
                  }}>
                  {DISCOUNT_TYPES.map((type) => (
                    <Pressable
                      key={type}
                      accessibilityRole="button"
                      accessibilityLabel={`Diskon ${typeLabel(type)}`}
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
                        {typeLabel(type)}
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
                accessibilityLabel="Nilai diskon item"
                value={discountText}
                onChangeText={setDiscountText}
                onSubmitEditing={save}
                style={fieldStyle}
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
                {formatRupiah(preview.gross)}
              </Text>
            </View>
            {preview.discountAmount > 0 ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 14, color: C.muted }}>Diskon</Text>
                <Text style={{ fontSize: 14, color: C.destructive }}>
                  −{formatRupiah(preview.discountAmount)}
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
                {formatRupiah(preview.subtotal)}
              </Text>
            </View>
          </View>

          {preview.issues.length > 0 ? (
            <View style={{ marginTop: 12, gap: 2 }}>
              {preview.issues.map((issue) => (
                <Text key={issue.code} style={{ fontSize: 12, color: C.destructive }}>
                  {issue.message}
                </Text>
              ))}
            </View>
          ) : null}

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
              onPress={save}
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
