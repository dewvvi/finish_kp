import { useEffect, useRef, useState, useCallback } from 'react';
import type {
  MenuCategory,
  Order,
  POSState,
  TableInfo,
  WSEvent,
} from '../types/pos';
import { apiFetch, getApiBaseUrl } from '../services/api';

const EMPTY_STATE: POSState = {
  categories: [],
  menu: [],
  orders: [],
  tables: [],
  orderSequence: 1,
};

export interface UsePOSRealtimeOptions {
  authToken: string | null;
  onOrderCreated?: (order: Order) => void;
  onUnauthorized?: () => void;
}

export function usePOSRealtime({
  authToken,
  onOrderCreated,
  onUnauthorized,
}: UsePOSRealtimeOptions) {
  const [state, setState] = useState<POSState>(EMPTY_STATE);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onOrderCreatedRef = useRef(onOrderCreated);
  onOrderCreatedRef.current = onOrderCreated;

  const onUnauthorizedRef = useRef(onUnauthorized);
  onUnauthorizedRef.current = onUnauthorized;

  const suppressNextToastRef = useRef(false);

  const handleApiError = useCallback((err: unknown) => {
    const message =
      err instanceof Error ? err.message : 'Terjadi kesalahan koneksi ke server';
    if (
      message.toLowerCase().includes('unauthorized') ||
      message.includes('401') ||
      message.toLowerCase().includes('token')
    ) {
      onUnauthorizedRef.current?.();
      return;
    }
    setError(message);
  }, []);

  const applyEvent = useCallback((event: WSEvent) => {
    switch (event.type) {
      case 'state:sync':
        setState(event.payload);
        setIsLoading(false);
        setError(null);
        break;
      case 'order:created':
        setState((prev) => ({
          ...prev,
          orders: [
            event.payload.order,
            ...prev.orders.filter((o) => o.id !== event.payload.order.id),
          ],
          tables: prev.tables.map((t) =>
            t.number === event.payload.table.number ? event.payload.table : t
          ),
        }));
        if (suppressNextToastRef.current) {
          suppressNextToastRef.current = false;
        } else {
          onOrderCreatedRef.current?.(event.payload.order);
        }
        break;
      case 'order:updated': {
        let isAdditionalOrder = false;
        setState((prev) => {
          const existingOrder = prev.orders.find(
            (o) => o.id === event.payload.order.id
          );
          const prevQty = existingOrder
            ? existingOrder.items.reduce((s, i) => s + i.quantity, 0)
            : 0;
          const nextQty = event.payload.order.items.reduce(
            (s, i) => s + i.quantity,
            0
          );

          isAdditionalOrder =
            event.payload.order.status === 'Diproses' &&
            Boolean(existingOrder) &&
            nextQty > prevQty;

          const normalizedOrder: Order = isAdditionalOrder
            ? { ...event.payload.order, isPrinted: false }
            : event.payload.order;

          const nextOrders = existingOrder
            ? prev.orders.map((o) =>
                o.id === normalizedOrder.id ? normalizedOrder : o
              )
            : [normalizedOrder, ...prev.orders];

          const nextTables = event.payload.table
            ? prev.tables.map((t) =>
                t.number === event.payload.table!.number ? event.payload.table! : t
              )
            : prev.tables;

          return { ...prev, orders: nextOrders, tables: nextTables };
        });

        if (event.payload.order.status === 'Diproses') {
          if (suppressNextToastRef.current) {
            suppressNextToastRef.current = false;
          } else {
            onOrderCreatedRef.current?.(event.payload.order);
          }
        }
        break;
      }
      case 'order:cancelled':
        setState((prev) => ({
          ...prev,
          orders: prev.orders.filter((o) => o.id !== event.payload.orderId),
          tables: event.payload.table
            ? prev.tables.map((t) =>
                t.number === event.payload.table!.number ? event.payload.table! : t
              )
            : prev.tables,
        }));
        break;
      case 'orders:printed':
        setState((prev) => {
          const map = new Map(event.payload.map((o) => [o.id, o]));
          return {
            ...prev,
            orders: prev.orders.map((o) => map.get(o.id) ?? o),
          };
        });
        break;
      case 'table:created':
        setState((prev) => ({
          ...prev,
          tables: [
            ...prev.tables.filter((t) => t.number !== event.payload.number),
            event.payload,
          ].sort((a, b) => Number(a.number) - Number(b.number)),
        }));
        break;
      case 'table:updated':
        setState((prev) => ({
          ...prev,
          tables: prev.tables
            .map((t) => (t.number === event.payload.number ? event.payload : t))
            .sort((a, b) => Number(a.number) - Number(b.number)),
        }));
        break;
      case 'table:deleted':
        setState((prev) => ({
          ...prev,
          tables: prev.tables.filter((t) => t.number !== event.payload),
        }));
        break;
      case 'menu:created':
        setState((prev) => ({
          ...prev,
          menu: [...prev.menu, event.payload],
        }));
        break;
      case 'menu:updated':
        setState((prev) => ({
          ...prev,
          menu: prev.menu.map((m) =>
            m.id === event.payload.id ? event.payload : m
          ),
        }));
        break;
      case 'menu:deleted':
        setState((prev) => ({
          ...prev,
          menu: prev.menu.filter((m) => m.id !== event.payload),
        }));
        break;
      case 'category:created':
        setState((prev) => ({
          ...prev,
          categories: [...prev.categories, event.payload],
        }));
        break;
      case 'category:updated':
        setState((prev) => ({
          ...prev,
          categories: prev.categories.map((c) =>
            c.id === event.payload.category.id ? event.payload.category : c
          ),
          menu: prev.menu.map((m) =>
            m.category === event.payload.previousName
              ? { ...m, category: event.payload.category.name }
              : m
          ),
        }));
        break;
      case 'category:deleted':
        setState((prev) => ({
          ...prev,
          categories: prev.categories.filter((c) => c.id !== event.payload),
        }));
        break;
    }
  }, []);

  const refreshState = useCallback(async () => {
    if (!authToken) return;
    try {
      const latest = await apiFetch<POSState>('/api/state', {}, authToken);
      setState(latest);
      setError(null);
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsLoading(false);
    }
  }, [authToken, handleApiError]);

  useEffect(() => {
    if (!authToken) {
      setState(EMPTY_STATE);
      setIsConnected(false);
      setIsLoading(false);
      setError(null);
      return;
    }

    let closed = false;
    setIsLoading(true);
    refreshState();

    const streamUrl = `${getApiBaseUrl()}/api/events/stream?token=${encodeURIComponent(
      authToken
    )}`;
    const eventSource = new EventSource(streamUrl);

    eventSource.onopen = () => {
      if (!closed) {
        setIsConnected(true);
        setError(null);
      }
    };

    const eventNames: Array<WSEvent['type']> = [
      'state:sync',
      'order:created',
      'order:updated',
      'order:cancelled',
      'orders:printed',
      'table:created',
      'table:updated',
      'table:deleted',
      'menu:created',
      'menu:updated',
      'menu:deleted',
      'category:created',
      'category:updated',
      'category:deleted',
    ];

    for (const evtName of eventNames) {
      eventSource.addEventListener(evtName, (rawEvt) => {
        try {
          const parsed = JSON.parse((rawEvt as MessageEvent).data) as WSEvent;
          applyEvent(parsed);
        } catch (err) {
          console.error('Failed parsing SSE payload:', err);
        }
      });
    }

    eventSource.onerror = () => {
      if (!closed) setIsConnected(false);
    };

    return () => {
      closed = true;
      eventSource.close();
      setIsConnected(false);
    };
  }, [authToken, applyEvent, refreshState]);

  const createCashierOrder = useCallback(
    async (payload: {
      tableNumber: string;
      customerName?: string;
      customerPhone?: string;
      note?: string;
      items: Array<{ menuId: string; quantity: number; note?: string }>;
    }): Promise<{ order: Order; table: TableInfo; isNewOrder: boolean } | undefined> => {
      if (!authToken) return undefined;
      suppressNextToastRef.current = true;
      try {
        const res = await apiFetch<{
          order: Order;
          table: TableInfo;
          isNewOrder: boolean;
        }>(
          '/api/orders',
          {
            method: 'POST',
            body: JSON.stringify(payload),
          },
          authToken
        );
        await refreshState();
        return res;
      } finally {
        suppressNextToastRef.current = false;
      }
    },
    [authToken, refreshState]
  );

  const modifyOrderItems = useCallback(
    async (
      orderId: string,
      payload: {
        updateItems?: Array<{ itemId: string; quantity: number; note?: string }>;
        removeItemIds?: string[];
        addItems?: Array<{ menuId: string; quantity: number; note?: string }>;
        note?: string;
      }
    ) => {
      if (!authToken) return;
      suppressNextToastRef.current = true;
      try {
        await apiFetch(
          `/api/orders/${encodeURIComponent(orderId)}`,
          {
            method: 'PUT',
            body: JSON.stringify(payload),
          },
          authToken
        );
        await refreshState();
      } finally {
        suppressNextToastRef.current = false;
      }
    },
    [authToken, refreshState]
  );

  const cancelOrder = useCallback(
    async (orderId: string, reason?: string) => {
      if (!authToken) return;
      await apiFetch(
        `/api/orders/${encodeURIComponent(orderId)}/cancel`,
        {
          method: 'POST',
          body: JSON.stringify({ reason: reason || '' }),
        },
        authToken
      );
      await refreshState();
    },
    [authToken, refreshState]
  );

  const confirmPayment = useCallback(
    async (orderId: string, paymentMethod: string) => {
      if (!authToken) return;
      const body = JSON.stringify({ paymentMethod, method: paymentMethod });
      await apiFetch(
        `/api/orders/${encodeURIComponent(orderId)}/confirm-payment`,
        { method: 'POST', body },
        authToken
      );
      await refreshState();
    },
    [authToken, refreshState]
  );

  const markOrdersPrinted = useCallback(
    async (orderIds: string[]) => {
      if (!authToken || orderIds.length === 0) return;
      const body = JSON.stringify({ orderIds });
      await apiFetch('/api/orders/mark-printed', { method: 'POST', body }, authToken);
      await refreshState();
    },
    [authToken, refreshState]
  );

const addTable = useCallback(
    async (
      number: string,
      capacity: number,
      floor: 1 | 2
    ): Promise<TableInfo | undefined> => {
      if (!authToken) return undefined;
      const created = await apiFetch<TableInfo>(
        '/api/tables',
        {
          method: 'POST',
          body: JSON.stringify({ number, capacity, floor }),
        },
        authToken
      );
      await refreshState();
      return created;
    },
    [authToken, refreshState]
  );

  const updateTable = useCallback(
    async (
      currentNumber: string,
      payload: { number: string; capacity: number; floor: 1 | 2 }
    ) => {
      if (!authToken) return;
      await apiFetch(
        `/api/tables/${encodeURIComponent(currentNumber)}`,
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        },
        authToken
      );
      await refreshState();
    },
    [authToken, refreshState]
  );

  const deleteTable = useCallback(
    async (tableNumber: string) => {
      if (!authToken) return;
      await apiFetch(
        `/api/tables/${encodeURIComponent(tableNumber)}`,
        { method: 'DELETE' },
        authToken
      );
      await refreshState();
    },
    [authToken, refreshState]
  );

  const confirmTableClean = useCallback(
    async (tableNumber: string) => {
      if (!authToken) return;
      await apiFetch(
        `/api/tables/${encodeURIComponent(tableNumber)}/confirm-clean`,
        { method: 'POST' },
        authToken
      );
      await refreshState();
    },
    [authToken, refreshState]
  );

  const createMenu = useCallback(
    async (payload: {
      name: string;
      category: MenuCategory;
      price: number;
      description: string;
      image: string;
      isActive: boolean;
    }) => {
      if (!authToken) return;
      await apiFetch(
        '/api/menu',
        { method: 'POST', body: JSON.stringify(payload) },
        authToken
      );
      await refreshState();
    },
    [authToken, refreshState]
  );

  const updateMenu = useCallback(
    async (
      id: string,
      payload: {
        name: string;
        category: MenuCategory;
        price: number;
        description: string;
        image: string;
        isActive: boolean;
      }
    ) => {
      if (!authToken) return;
      await apiFetch(
        `/api/menu/${encodeURIComponent(id)}`,
        { method: 'PUT', body: JSON.stringify(payload) },
        authToken
      );
      await refreshState();
    },
    [authToken, refreshState]
  );

  const toggleMenu = useCallback(
    async (id: string) => {
      if (!authToken) return;
      await apiFetch(
        `/api/menu/${encodeURIComponent(id)}/toggle`,
        { method: 'PATCH' },
        authToken
      );
      await refreshState();
    },
    [authToken, refreshState]
  );

  const deleteMenu = useCallback(
    async (id: string) => {
      if (!authToken) return;
      await apiFetch(
        `/api/menu/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        authToken
      );
      await refreshState();
    },
    [authToken, refreshState]
  );

  const createCategory = useCallback(
    async (name: string) => {
      if (!authToken) return;
      await apiFetch(
        '/api/categories',
        { method: 'POST', body: JSON.stringify({ name }) },
        authToken
      );
      await refreshState();
    },
    [authToken, refreshState]
  );

  const updateCategory = useCallback(
    async (id: string, name: string) => {
      if (!authToken) return;
      await apiFetch(
        `/api/categories/${encodeURIComponent(id)}`,
        { method: 'PUT', body: JSON.stringify({ name }) },
        authToken
      );
      await refreshState();
    },
    [authToken, refreshState]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      if (!authToken) return;
      await apiFetch(
        `/api/categories/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        authToken
      );
      await refreshState();
    },
    [authToken, refreshState]
  );

  return {
    categories: state.categories,
    menu: state.menu,
    orders: state.orders,
    tables: state.tables,
    isLoading,
    isConnected,
    error,
    refreshState,
    createCashierOrder,
    modifyOrderItems,
    cancelOrder,
    confirmPayment,
    markOrdersPrinted,
    addTable,
    updateTable,
    deleteTable,
    confirmTableClean,
    createMenu,
    updateMenu,
    toggleMenu,
    deleteMenu,
    createCategory,
    updateCategory,
    deleteCategory,
  };
}