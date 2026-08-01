/** `kg` items are weighed, so their quantity may be fractional. */
export type Unit = 'pcs' | 'kg';

export type ProductCategory =
  | 'Sembako'
  | 'Makanan Instan'
  | 'Minuman'
  | 'Sayur & Bumbu'
  | 'Kebersihan'
  | 'Lainnya';

export type Product = {
  id: string;
  name: string;
  category: ProductCategory;
  unit: Unit;
  /** Price in rupiah, per `unit`. */
  price: number;
  /** Stock in `unit`. */
  stock: number;
  barcode: string;
};

export const CATEGORIES: ProductCategory[] = [
  'Sembako',
  'Makanan Instan',
  'Minuman',
  'Sayur & Bumbu',
  'Kebersihan',
  'Lainnya',
];

/** Dummy catalogue — replace with the real product API when it exists. */
export const PRODUCTS: Product[] = [
  { id: 'p-01', name: 'Beras Ramos 5kg', category: 'Sembako', unit: 'pcs', price: 62000, stock: 18, barcode: '8991002101001' },
  { id: 'p-02', name: 'Beras Pandan Wangi', category: 'Sembako', unit: 'kg', price: 14500, stock: 120, barcode: '8991002101002' },
  { id: 'p-03', name: 'Gula Pasir Gulaku 1kg', category: 'Sembako', unit: 'pcs', price: 16000, stock: 40, barcode: '8991002101003' },
  { id: 'p-04', name: 'Minyak Goreng Sania 2L', category: 'Sembako', unit: 'pcs', price: 38000, stock: 24, barcode: '8991002101004' },
  { id: 'p-05', name: 'Tepung Terigu Segitiga Biru 1kg', category: 'Sembako', unit: 'pcs', price: 13000, stock: 31, barcode: '8991002101005' },
  { id: 'p-06', name: 'Telur Ayam Negeri', category: 'Sembako', unit: 'kg', price: 28000, stock: 45, barcode: '8991002101006' },
  { id: 'p-07', name: 'Indomie Goreng', category: 'Makanan Instan', unit: 'pcs', price: 3500, stock: 240, barcode: '8991002101007' },
  { id: 'p-08', name: 'Indomie Soto Mie', category: 'Makanan Instan', unit: 'pcs', price: 3300, stock: 0, barcode: '8991002101008' },
  { id: 'p-09', name: 'Sarden ABC 155g', category: 'Makanan Instan', unit: 'pcs', price: 11000, stock: 52, barcode: '8991002101009' },
  { id: 'p-10', name: 'Kopi Kapal Api Special 165g', category: 'Minuman', unit: 'pcs', price: 12000, stock: 28, barcode: '8991002101010' },
  { id: 'p-11', name: 'Teh Sariwangi 25s', category: 'Minuman', unit: 'pcs', price: 9500, stock: 36, barcode: '8991002101011' },
  { id: 'p-12', name: 'Susu Ultra Milk 1L', category: 'Minuman', unit: 'pcs', price: 19000, stock: 15, barcode: '8991002101012' },
  { id: 'p-13', name: 'Aqua Botol 600ml', category: 'Minuman', unit: 'pcs', price: 4000, stock: 0, barcode: '8991002101013' },
  { id: 'p-14', name: 'Bawang Merah', category: 'Sayur & Bumbu', unit: 'kg', price: 42000, stock: 12, barcode: '8991002101014' },
  { id: 'p-15', name: 'Bawang Putih', category: 'Sayur & Bumbu', unit: 'kg', price: 38000, stock: 9, barcode: '8991002101015' },
  { id: 'p-16', name: 'Cabai Merah Keriting', category: 'Sayur & Bumbu', unit: 'kg', price: 55000, stock: 6, barcode: '8991002101016' },
  { id: 'p-17', name: 'Sabun Lifebuoy 250ml', category: 'Kebersihan', unit: 'pcs', price: 22000, stock: 20, barcode: '8991002101017' },
  { id: 'p-18', name: 'Deterjen Rinso 800g', category: 'Kebersihan', unit: 'pcs', price: 24000, stock: 17, barcode: '8991002101018' },
  { id: 'p-19', name: 'Pasta Gigi Pepsodent 190g', category: 'Kebersihan', unit: 'pcs', price: 17000, stock: 0, barcode: '8991002101019' },
  { id: 'p-20', name: 'Gas LPG 3kg', category: 'Lainnya', unit: 'pcs', price: 22000, stock: 8, barcode: '8991002101020' },
];

/** Intl is not guaranteed on every Hermes build, so format manually. */
export function formatRupiah(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '-' : '';
  const digits = Math.abs(rounded).toString();
  return `${sign}Rp${digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

/** Weighed goods show up to 3 decimals with an id-ID comma; pcs stay integer. */
export function formatQty(qty: number, unit: Unit): string {
  if (unit === 'pcs') return String(Math.round(qty));
  return String(Number(qty.toFixed(3))).replace('.', ',');
}

/** Weighed goods step by 0.25 kg, discrete goods by 1. */
export function stepFor(unit: Unit): number {
  return unit === 'kg' ? 0.25 : 1;
}
