import type { CartItem, MenuItem, OrderReceipt } from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(
  /\/+$/,
  ''
);

export function getApiBaseUrl(): string {
  return API_BASE;
}

export function resolveMenuImageUrl(path: string): string {
  if (!path) return '';
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('data:')
  ) {
    return path;
  }
  return `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;
}

export interface DynamicCategoryItem {
  id: string;
  label: string;
  emoji?: string;
}

const CATEGORY_EMOJI_MAP: Record<string, string> = {
  noodles: '🍜',
  rice: '🍛',
  soup: '🍲',
  'fortunate food': '🥗',
  food: '🥗',
  coffee: '☕',
  'soy milk': '🥛',
  'ice cream': '🍨',
  drink: '🍹',
  bread: '🍞',
  burger: '🍔',
  pizza: '🍕',
  'new menu': '✨',
};

const CANONICAL_CATEGORY_ORDER = [
  'Noodles',
  'Rice',
  'Soup',
  'Fortunate Food',
  'Coffee',
  'Soy Milk',
  'Ice Cream',
  'Drink',
  'Bread',
  'Burger',
  'Pizza',
  'New Menu',
];

export function getCategoryEmoji(categoryName: string): string {
  return CATEGORY_EMOJI_MAP[categoryName.trim().toLowerCase()] || '🍽️';
}

export interface BackendOrderDTO {
  id: string;
  orderNumber?: string;
  tableNumber: string;
  tableCode?: string;
  customerName?: string;
  customerPhone?: string;
  status: 'Diproses' | 'Selesai';
  createdAtLabel: string;
  createdAtIso: string;
  items: Array<{
    id?: string;
    menuId: string;
    name: string;
    price: number;
    quantity: number;
    image: string;
    note?: string;
    batchNumber?: number;
  }>;
  note: string;
  totalAmount: number;
  batchCount?: number;
}

function formatReceiptDateTime(iso: string | undefined, fallback: string): string {
  if (!iso) return fallback;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return fallback;

  const datePart = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
    .format(date)
    .replace(/\./g, '');

  const timePart = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(date)
    .replace('.', ':');

  return `${datePart}, ${timePart} WIB`;
}

export function mapBackendOrderToReceipt(
  order: BackendOrderDTO,
  menuMap: Map<string, MenuItem>
): OrderReceipt {
  const mappedItems: CartItem[] = order.items.map((oi) => {
    const foundMenu = menuMap.get(oi.menuId);
    const item: MenuItem = foundMenu ?? {
      id: oi.menuId,
      name: oi.name,
      category: 'Menu',
      price: oi.price,
      image: resolveMenuImageUrl(oi.image),
      description: '',
    };
    return {
      item: {
        ...item,
        price: oi.price,
        image: resolveMenuImageUrl(oi.image || item.image),
      },
      quantity: oi.quantity,
      note: oi.note || '',
    };
  });

  return {
    orderNumber: order.orderNumber || order.id,
    tableNumber: order.tableNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    createdAt: formatReceiptDateTime(order.createdAtIso, order.createdAtLabel),
    items: mappedItems,
    total: order.totalAmount,
    status: order.status === 'Selesai' ? 'Selesai' : 'Menunggu Pembayaran',
    orderCount: order.batchCount ?? 1,
    isAdditionalOrder: false,
  };
}

export class QrApiError extends Error {
  status: number;
  code?: string;
  holderName?: string;
  hasActiveOrder?: boolean;
  expiresAt?: string | null;
  serverNow?: string;

  constructor(
    message: string,
    status: number,
    data?: {
      code?: string;
      holderName?: string;
      hasActiveOrder?: boolean;
      expiresAt?: string | null;
      serverNow?: string;
    }
  ) {
    super(message);
    this.name = 'QrApiError';
    this.status = status;
    this.code = data?.code;
    this.holderName = data?.holderName;
    this.hasActiveOrder = data?.hasActiveOrder;
    this.expiresAt = data?.expiresAt;
    this.serverNow = data?.serverNow;
  }
}

export interface TableSessionValidationResponse {
  valid: boolean;
  error?: string;
  table?: { number: string; code: string; capacity: number; status: string };
  hasActiveSession?: boolean;
  hasActiveOrder?: boolean;
  holderName?: string | null;
  isSessionAuthorized?: boolean;
  expiresAt?: string | null;
  serverNow?: string;
  activeOrder?: BackendOrderDTO | null;
  sessionToken?: string | null;
}

export async function validateQrTableSession(
  tableParam: string,
  qrToken: string,
  sessionToken?: string | null
): Promise<TableSessionValidationResponse> {
  const params = new URLSearchParams({
    table: tableParam,
    token: qrToken,
  });
  if (sessionToken) {
    params.set('sessionToken', sessionToken);
  }
  const res = await fetch(`${API_BASE}/api/public/session?${params.toString()}`, {
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) {
    return { valid: false, error: data.error || 'QR Code meja tidak valid.' };
  }
  return data;
}

export async function claimTableSession(payload: {
  tableNumber: string;
  qrToken: string;
  customerName: string;
  customerPhone: string;
}): Promise<{
  sessionToken: string;
  holderName: string;
  hasActiveOrder: boolean;
  expiresAt: string | null;
  serverNow: string;
}> {
  const res = await fetch(`${API_BASE}/api/public/session/claim`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new QrApiError(
      data.error || 'Gagal menyimpan data pemesan.',
      res.status,
      data
    );
  }
  return data;
}

export async function joinTableSession(payload: {
  tableNumber: string;
  qrToken: string;
}): Promise<{
  sessionToken: string;
  holderName: string;
  hasActiveOrder: boolean;
  expiresAt: string | null;
  serverNow: string;
  activeOrder?: BackendOrderDTO | null;
}> {
  const res = await fetch(`${API_BASE}/api/public/session/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new QrApiError(
      data.error || 'Gagal bergabung ke sesi meja.',
      res.status,
      data
    );
  }
  return data;
}

export async function fetchPublicCatalog(): Promise<{
  menu: MenuItem[];
  categories: DynamicCategoryItem[];
}> {
  const res = await fetch(`${API_BASE}/api/public/menu`, {
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error('Gagal memuat daftar menu dari server.');
  }

  const data = (await res.json()) as {
    menu: MenuItem[];
    categories?: Array<{ id?: string; name: string }>;
  };

  const mappedMenu: MenuItem[] = (data.menu || []).map((m) => ({
    ...m,
    image: resolveMenuImageUrl(m.image),
  }));

  const orderedNames: string[] = [];
  const seen = new Set<string>();

  const pushUniqueCategory = (rawName: string) => {
    const trimmed = rawName.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      orderedNames.push(trimmed);
    }
  };

  if (Array.isArray(data.categories) && data.categories.length > 0) {
    data.categories.forEach((c) => pushUniqueCategory(c.name));
  } else {
    CANONICAL_CATEGORY_ORDER.forEach((name) => {
      if (mappedMenu.some((m) => m.category.trim().toLowerCase() === name.toLowerCase())) {
        pushUniqueCategory(name);
      }
    });
  }

  mappedMenu.forEach((m) => pushUniqueCategory(m.category));

  const categories: DynamicCategoryItem[] = orderedNames.map((name) => ({
    id: name,
    label: name,
    emoji: getCategoryEmoji(name),
  }));

  return { menu: mappedMenu, categories };
}

export async function fetchPublicMenu(): Promise<MenuItem[]> {
  const { menu } = await fetchPublicCatalog();
  return menu;
}

export async function submitQrOrder(payload: {
  tableNumber: string;
  qrToken: string;
  sessionToken?: string | null;
  targetOrderId?: string;
  customerName?: string;
  customerPhone?: string;
  items: CartItem[];
}): Promise<{
  order: BackendOrderDTO;
  sessionToken: string;
  isNewOrder: boolean;
}> {
  const res = await fetch(`${API_BASE}/api/public/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tableNumber: payload.tableNumber,
      qrToken: payload.qrToken,
      sessionToken: payload.sessionToken || undefined,
      targetOrderId: payload.targetOrderId,
      customerName: payload.customerName || undefined,
      customerPhone: payload.customerPhone || undefined,
      items: payload.items.map((ci) => ({
        menuId: ci.item.id,
        quantity: ci.quantity,
        note: ci.note || '',
      })),
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new QrApiError(
      data.error || 'Gagal mengirim pesanan ke server.',
      res.status,
      data
    );
  }
  return data;
}