export type CategoryType = string;

export interface MenuItem {
  id: string;
  name: string;
  shortName?: string;
  category: CategoryType;
  price: number;
  image: string;
  description: string;
  isActive?: boolean;
  tag?: 'Favorit' | 'Baru' | 'Rekomendasi';
  calories?: string;
}

export interface CartItem {
  item: MenuItem;
  quantity: number;
  note?: string;
}

export interface OrderReceipt {
  orderNumber: string;
  tableNumber: string;
  customerName?: string;
  customerPhone?: string;
  createdAt: string;
  items: CartItem[];
  total: number;
  status: 'Menunggu Pembayaran' | 'Sedang Diproses' | 'Selesai';
  orderCount?: number;
  isAdditionalOrder?: boolean;
  subtotal?: number;
  previousTotal?: number;
}
