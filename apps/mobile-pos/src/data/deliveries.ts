/**
 * Dummy delivery orders — replace with the ordering app's API when it exists.
 *
 * These arrive from another application: the cashier never types one in, they
 * accept it and run it through the process. The shape is therefore what an API
 * payload would look like, snapshotted prices included, and the items are plain
 * `SalesOrderItem`s so the same calculation engine prices them.
 */
import type {
  Discount,
  SalesOrderItem,
} from '@/modules/order/utils/sales-order';
import { PRODUCTS } from './products';
import { taxCategoryForProductId } from './tax';

export type DeliveryStatus =
  | 'NEW'
  | 'PREPARING'
  | 'READY'
  | 'DELIVERING'
  | 'COMPLETED'
  | 'CANCELLED';

/** Where the order came from. Everything is `APP` until other channels land. */
export type DeliveryChannel = 'APP' | 'WHATSAPP' | 'PHONE';

export type PaymentMethod = 'COD' | 'TRANSFER' | 'QRIS';

/** Deliberately separate from `DeliveryStatus`: a COD order ships unpaid. */
export type PaymentStatus = 'UNPAID' | 'PAID';

export type DeliveryCustomer = {
  name: string;
  phone: string;
  address: string;
  /** Free text from the customer — "pagar hijau, jangan bel". */
  note?: string;
};

/** Append-only audit trail. The backend owns this once there is one. */
export type DeliveryEvent = {
  status: DeliveryStatus;
  /** Epoch milliseconds. */
  at: number;
  /** Why, for the transitions that demand a reason. */
  reason?: string;
};

export type DeliveryOrder = {
  id: string;
  /** What the cashier and the customer say out loud. */
  code: string;
  status: DeliveryStatus;
  channel: DeliveryChannel;
  customer: DeliveryCustomer;
  /** Epoch milliseconds the order arrived. */
  placedAt: number;
  /** Epoch milliseconds the customer wants it; unset means as soon as possible. */
  scheduledFor?: number;
  items: SalesOrderItem[];
  orderDiscount?: Discount;
  /** Ongkir in rupiah. Entered by the cashier until zone tariffs exist. */
  deliveryFee: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  courierName?: string;
  timeline: DeliveryEvent[];
};

/**
 * Seed times are relative to app start rather than fixed dates, so the queue
 * always looks like a live morning instead of a three-week-old backlog.
 */
const START = Date.now();

function minutesAgo(minutes: number): number {
  return START - minutes * 60_000;
}

function item(
  id: string,
  productId: string,
  productName: string,
  unit: SalesOrderItem['unit'],
  qty: number,
  unitPrice: number,
  discount?: Discount
): SalesOrderItem {
  return {
    id,
    productId,
    productName,
    unit,
    qty,
    unitPrice,
    discount,
    // The ordering app will send the category with the line; until then it is
    // resolved from the catalogue, as the backend would at checkout.
    taxCategory: taxCategoryForProductId(PRODUCTS, productId),
  };
}

export const DELIVERIES: DeliveryOrder[] = [
  {
    id: 'd-01',
    code: 'DLV-2401',
    status: 'NEW',
    channel: 'APP',
    customer: {
      name: 'Bu Sari',
      phone: '0812-3456-7890',
      address: 'Jl. Melati No. 12, RT 03 / RW 05, Kel. Sukamaju',
      note: 'Rumah pagar hijau, tolong jangan bel — bayi tidur.',
    },
    placedAt: minutesAgo(4),
    items: [
      item('l-01', 'p-01', 'Beras Ramos 5kg', 'pcs', 1, 62000),
      item('l-02', 'p-07', 'Indomie Goreng', 'pcs', 10, 3500, {
        type: 'PERCENTAGE',
        value: 10,
      }),
      item('l-03', 'p-03', 'Gula Pasir Gulaku 1kg', 'pcs', 2, 16000),
    ],
    deliveryFee: 10000,
    paymentMethod: 'COD',
    paymentStatus: 'UNPAID',
    timeline: [{ status: 'NEW', at: minutesAgo(4) }],
  },
  {
    id: 'd-02',
    code: 'DLV-2402',
    status: 'NEW',
    channel: 'APP',
    customer: {
      name: 'Pak Budi',
      phone: '0813-2211-9088',
      address: 'Perum Griya Asri Blok C2 No. 7',
    },
    placedAt: minutesAgo(17),
    items: [
      // Pepsodent is out of stock in the catalogue: this order cannot be
      // accepted until the cashier removes it.
      item('l-04', 'p-19', 'Pasta Gigi Pepsodent 190g', 'pcs', 2, 17000),
      item('l-05', 'p-12', 'Susu Ultra Milk 1L', 'pcs', 3, 19000),
    ],
    deliveryFee: 8000,
    paymentMethod: 'QRIS',
    paymentStatus: 'PAID',
    timeline: [{ status: 'NEW', at: minutesAgo(17) }],
  },
  {
    id: 'd-03',
    code: 'DLV-2403',
    status: 'PREPARING',
    channel: 'APP',
    customer: {
      name: 'Warung Bu Tini',
      phone: '0857-8899-1122',
      address: 'Jl. Kenanga No. 3, sebelah bengkel',
      note: 'Bawang jangan yang sudah tunas ya.',
    },
    placedAt: minutesAgo(26),
    items: [
      item('l-06', 'p-14', 'Bawang Merah', 'kg', 0.5, 42000),
      item('l-07', 'p-02', 'Beras Pandan Wangi', 'kg', 2, 14500),
      item('l-08', 'p-04', 'Minyak Goreng Sania 2L', 'pcs', 1, 38000),
    ],
    orderDiscount: { type: 'PERCENTAGE', value: 5 },
    deliveryFee: 12000,
    paymentMethod: 'COD',
    paymentStatus: 'UNPAID',
    timeline: [
      { status: 'NEW', at: minutesAgo(26) },
      { status: 'PREPARING', at: minutesAgo(21) },
    ],
  },
  {
    id: 'd-04',
    code: 'DLV-2404',
    status: 'READY',
    channel: 'WHATSAPP',
    customer: {
      name: 'Mbak Rina',
      phone: '0821-4567-3311',
      address: 'Kos Putri Anggrek, Jl. Diponegoro No. 45, kamar 8',
    },
    placedAt: minutesAgo(38),
    items: [
      item('l-09', 'p-20', 'Gas LPG 3kg', 'pcs', 1, 22000),
      item('l-10', 'p-10', 'Kopi Kapal Api Special 165g', 'pcs', 2, 12000),
    ],
    deliveryFee: 15000,
    paymentMethod: 'TRANSFER',
    paymentStatus: 'PAID',
    timeline: [
      { status: 'NEW', at: minutesAgo(38) },
      { status: 'PREPARING', at: minutesAgo(33) },
      { status: 'READY', at: minutesAgo(9) },
    ],
  },
  {
    id: 'd-05',
    code: 'DLV-2405',
    status: 'DELIVERING',
    channel: 'APP',
    customer: {
      name: 'Pak Hendra',
      phone: '0878-1200-4567',
      address: 'Jl. Cempaka Raya No. 88',
    },
    placedAt: minutesAgo(52),
    items: [
      item('l-11', 'p-07', 'Indomie Goreng', 'pcs', 20, 3500),
      item('l-12', 'p-11', 'Teh Sariwangi 25s', 'pcs', 2, 9500),
    ],
    deliveryFee: 10000,
    paymentMethod: 'COD',
    paymentStatus: 'UNPAID',
    courierName: 'Dedi',
    timeline: [
      { status: 'NEW', at: minutesAgo(52) },
      { status: 'PREPARING', at: minutesAgo(48) },
      { status: 'READY', at: minutesAgo(40) },
      { status: 'DELIVERING', at: minutesAgo(12) },
    ],
  },
  {
    id: 'd-06',
    code: 'DLV-2406',
    status: 'COMPLETED',
    channel: 'APP',
    customer: {
      name: 'Bu Endang',
      phone: '0811-9090-2233',
      address: 'Jl. Mawar No. 21',
    },
    placedAt: minutesAgo(95),
    items: [
      item('l-13', 'p-12', 'Susu Ultra Milk 1L', 'pcs', 2, 19000),
      item('l-14', 'p-09', 'Sarden ABC 155g', 'pcs', 3, 11000),
    ],
    deliveryFee: 8000,
    paymentMethod: 'TRANSFER',
    paymentStatus: 'PAID',
    courierName: 'Dedi',
    timeline: [
      { status: 'NEW', at: minutesAgo(95) },
      { status: 'PREPARING', at: minutesAgo(90) },
      { status: 'READY', at: minutesAgo(82) },
      { status: 'DELIVERING', at: minutesAgo(70) },
      { status: 'COMPLETED', at: minutesAgo(51) },
    ],
  },
  {
    id: 'd-07',
    code: 'DLV-2407',
    status: 'CANCELLED',
    channel: 'PHONE',
    customer: {
      name: 'Pak Joko',
      phone: '0856-3344-7788',
      address: 'Jl. Sudirman No. 140, ruko lantai 2',
    },
    placedAt: minutesAgo(120),
    items: [item('l-15', 'p-13', 'Aqua Botol 600ml', 'pcs', 24, 4000)],
    deliveryFee: 10000,
    paymentMethod: 'COD',
    paymentStatus: 'UNPAID',
    timeline: [
      { status: 'NEW', at: minutesAgo(120) },
      { status: 'CANCELLED', at: minutesAgo(116), reason: 'Stok habis' },
    ],
  },
];
