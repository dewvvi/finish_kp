export type MenuCategory = string;

export interface CategoryItem {
  id: string;
  name: string;
}

export interface MenuItem {
  id: string;
  name: string;
  shortName?: string;
  category: MenuCategory;
  price: number;
  image: string;
  description: string;
  isActive: boolean;
  tag?: 'Favorit' | 'Baru' | 'Rekomendasi';
  calories?: string;
}

export type OrderStatus = 'Diproses' | 'Selesai' | 'Dibatalkan';
export type PaymentMethod = 'QRIS Kasir' | 'Tunai / Cash' | 'EDC Debit';

export interface OrderItem {
  id?: string;
  menuId: string;
  name: string;
  price: number;
  quantity: number;
  image: string;
  note?: string;
  batchNumber?: number;
  isPrinted?: boolean;
}

export interface Order {
  id: string; 
  orderYear?: number;
  orderYearSeq?: number;
  orderNumber?: string; // e.g. "00001"
  tableNumber: string; // e.g. "05"
  tableCode?: string; // e.g. "M05"
  customerName?: string;
  customerPhone?: string;
  status: OrderStatus;
  createdAtLabel: string; // e.g. "09:40 WIB"
  createdAtIso: string;
  items: OrderItem[];
  note: string;
  totalAmount: number;
  batchCount?: number;
  paymentMethod?: PaymentMethod;
  paidAtLabel?: string;
  isPrinted?: boolean;
  printedAtLabel?: string;
}

export type TableStatus = 'Tersedia' | 'Sedang digunakan';

export interface TableInfo {
  id?: string;
  number: string; // "01"
  code?: string; // "M01"
  floor?: 1 | 2;
  capacity: number;
  status: TableStatus;
  activeOrderId?: string;
  activeOrderNumber?: string; // e.g. "00001"
  cleaningSince?: string; // e.g. "09:45"
  isActive?: boolean;
  qrToken?: string;
  qrUrl?: string;
}

export interface POSState {
  categories: CategoryItem[];
  menu: MenuItem[];
  orders: Order[];
  tables: TableInfo[];
  orderSequence: number;
}

export type SSEEvent =
  | { type: 'state:sync'; payload: POSState }
  | { type: 'order:created'; payload: { order: Order; table: TableInfo } }
  | { type: 'order:updated'; payload: { order: Order; table?: TableInfo } }
  | { type: 'order:cancelled'; payload: { orderId: string; table?: TableInfo } }
  | { type: 'orders:printed'; payload: Order[] }
  | { type: 'table:created'; payload: TableInfo }
  | { type: 'table:updated'; payload: TableInfo }
  | { type: 'table:deleted'; payload: string }
  | { type: 'menu:created'; payload: MenuItem }
  | { type: 'menu:updated'; payload: MenuItem }
  | { type: 'menu:deleted'; payload: string }
  | { type: 'category:created'; payload: CategoryItem }
  | { type: 'category:updated'; payload: { category: CategoryItem; previousName: string } }
  | { type: 'category:deleted'; payload: string };

export interface QRISPaymentIntent {
  paymentId: string;
  orderId: string;
  tableNumber: string;
  referenceCode: string;
  amountDue: number;
  provider: 'MANUAL_QRIS' | 'GATEWAY_QRIS';
  verificationStatus: 'PENDING_VERIFICATION' | 'VERIFIED_MANUAL' | 'VERIFIED_WEBHOOK';
  merchantName: string;
  merchantNmid: string;
  qrisStaticImageUrl: string;
  qrisPayload?: string;
}