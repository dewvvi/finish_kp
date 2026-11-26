import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import QRCode from 'qrcode';
import { createServer as createViteServer } from 'vite';
import type {
  CategoryItem,
  MenuCategory,
  MenuItem,
  Order,
  OrderItem,
  PaymentMethod,
  POSState,
  TableInfo,
  TableStatus,
  WSEvent,
} from './src/types/pos';
import {
  INITIAL_CATEGORY_NAMES,
  INITIAL_MENU_DATA,
  slugifyMenuId,
  UPLOADED_MENU_DATA,
} from './src/data/menuData';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'pos-state.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours max in-memory session

interface CashierAuthRecord {
  username: string;
  passwordHash: string;
}

interface PersistedState extends POSState {
  cashierAuth?: CashierAuthRecord;
}

function getPublicState(state: PersistedState): POSState {
  return {
    categories: state.categories,
    menu: state.menu,
    orders: state.orders,
    tables: state.tables,
    orderSequence: state.orderSequence,
  };
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(keyHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeEqualString(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signSessionId(sessionId: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(sessionId).digest('hex');
}

function formatWibTime(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hour}:${minute}`;
}

function createInitialState(): PersistedState {
  const categories: CategoryItem[] = INITIAL_CATEGORY_NAMES.map((name) => ({
    id: slugifyMenuId(name),
    name,
  }));
  const menu: MenuItem[] = INITIAL_MENU_DATA.map((item) => ({ ...item }));
  const orders: Order[] = [];

  const tables: TableInfo[] = [
    { number: '01', capacity: 2, status: 'Tersedia' },
    { number: '02', capacity: 3, status: 'Tersedia' },
    { number: '03', capacity: 4, status: 'Tersedia' },
    { number: '04', capacity: 4, status: 'Tersedia' },
    { number: '05', capacity: 4, status: 'Tersedia' },
    { number: '06', capacity: 4, status: 'Tersedia' },
    { number: '07', capacity: 4, status: 'Tersedia' },
    { number: '08', capacity: 4, status: 'Tersedia' },
    { number: '09', capacity: 4, status: 'Tersedia' },
    { number: '10', capacity: 6, status: 'Tersedia' },
    { number: '11', capacity: 6, status: 'Tersedia' },
    { number: '12', capacity: 6, status: 'Tersedia' },
    { number: '13', capacity: 6, status: 'Tersedia' },
    { number: '14', capacity: 6, status: 'Tersedia' },
    { number: '15', capacity: 6, status: 'Tersedia' },
    { number: '16', capacity: 8, status: 'Tersedia' },
    { number: '17', capacity: 10, status: 'Tersedia' },
  ];

  return {
    categories,
    menu,
    orders,
    tables,
    orderSequence: 1,
  };
}

function migrateMenuAndOrders(parsed: POSState): boolean {
  let changed = false;
  const uploadedIds = new Set(UPLOADED_MENU_DATA.map((item) => item.id));
  const removedMenuIds = new Set([
    'herbal-warm-tea',
    'iced-fortunate-latte',
    'bakso-jamur-soup',
    'menu-2',
    'menu-3',
    'menu-12',
  ]);
  const removedMenuNames = new Set([
    'herbal warm tea',
    'iced fortunate latte',
    'bakso jamur soup',
  ]);

  // 0. Remove deleted legacy menu items
  const beforeLen = parsed.menu.length;
  parsed.menu = parsed.menu.filter(
    (m) =>
      !removedMenuIds.has(m.id) &&
      !removedMenuNames.has(m.name.trim().toLowerCase())
  );
  if (parsed.menu.length !== beforeLen) {
    changed = true;
  }

  // 1. Normalize legacy imageUrl -> image on existing menu items
  parsed.menu = parsed.menu.map((raw) => {
    const legacy = raw as MenuItem & { imageUrl?: string };
    const resolvedImage = legacy.image || legacy.imageUrl || '';
    const needsFieldFix = !legacy.image || 'imageUrl' in legacy || typeof legacy.price !== 'number';
    if (needsFieldFix) {
      changed = true;
    }
    return {
      id: legacy.id,
      name: legacy.name,
      category: legacy.category,
      price: Number(legacy.price) || 0,
      image: resolvedImage,
      description: legacy.description ?? '',
      isActive: legacy.isActive !== undefined ? Boolean(legacy.isActive) : true,
    };
  });

  // 2. Upsert menu catalog without deleting other custom items
  for (const seed of INITIAL_MENU_DATA) {
    const idx = parsed.menu.findIndex(
      (m) =>
        m.id === seed.id ||
        m.name.trim().toLowerCase() === seed.name.trim().toLowerCase()
    );

    if (idx === -1) {
      parsed.menu.push({ ...seed });
      changed = true;
    } else {
      const existing = parsed.menu[idx];
      const isLegacySeed =
        existing.id.startsWith('menu-') || existing.image.startsWith('/src/assets/images/');
      const isUploadedSeed = uploadedIds.has(seed.id);

      if (isUploadedSeed && isLegacySeed) {
        parsed.menu[idx] = {
          ...seed,
          isActive: seed.isActive,
        };
        changed = true;
      } else if (!isUploadedSeed && existing.id.startsWith('menu-')) {
        parsed.menu[idx] = {
          ...existing,
          id: seed.id,
        };
        changed = true;
      }
    }
  }

  // 3. Normalize legacy imageUrl -> image on orders, replace removed legacy order items, & sync menu references
  const menuById = new Map(parsed.menu.map((m) => [m.id, m]));
  const menuByName = new Map(parsed.menu.map((m) => [m.name.trim().toLowerCase(), m]));
  const replacementByRemovedId: Record<string, string> = {
    'iced-fortunate-latte': 'dumpling-soup',
    'menu-3': 'dumpling-soup',
    'herbal-warm-tea': 'seaweed-soup',
    'menu-2': 'seaweed-soup',
    'bakso-jamur-soup': 'tomyum-soup',
    'menu-12': 'tomyum-soup',
  };

  parsed.orders = parsed.orders.map((order) => {
    let orderChanged = false;
    const updatedItems = order.items.map((rawItem) => {
      const legacyItem = rawItem as OrderItem & { imageUrl?: string };
      const replacementId = replacementByRemovedId[legacyItem.menuId];
      if (replacementId) {
        const repMenu = menuById.get(replacementId);
        if (repMenu) {
          orderChanged = true;
          changed = true;
          return {
            menuId: repMenu.id,
            name: repMenu.name,
            price: repMenu.price,
            quantity: Number(legacyItem.quantity) || 1,
            image: repMenu.image,
          };
        }
      }

      const matchedMenu =
        menuById.get(legacyItem.menuId) ??
        menuByName.get(legacyItem.name.trim().toLowerCase());
      const resolvedImage =
        matchedMenu?.image || legacyItem.image || legacyItem.imageUrl || '';
      const resolvedMenuId = matchedMenu?.id || legacyItem.menuId;

      if (
        'imageUrl' in legacyItem ||
        legacyItem.image !== resolvedImage ||
        legacyItem.menuId !== resolvedMenuId
      ) {
        changed = true;
      }

      return {
        menuId: resolvedMenuId,
        name: legacyItem.name,
        price: Number(legacyItem.price) || 0,
        quantity: Number(legacyItem.quantity) || 1,
        image: resolvedImage,
      };
    });

    const totalAmount = orderChanged
      ? updatedItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
      : order.totalAmount;

    return {
      ...order,
      items: updatedItems,
      totalAmount,
    };
  });

  return changed;
}

function loadState(): PersistedState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed && Array.isArray(parsed.menu) && Array.isArray(parsed.orders) && Array.isArray(parsed.tables)) {
        let shouldSave = false;

        // Upgrade legacy 10-table uniform seed to 17 varied-capacity tables
        if (parsed.tables.length === 10 && parsed.tables.every((t) => t.capacity === 4)) {
          const capacityMap: Record<string, number> = {
            '01': 2,
            '02': 3,
            '03': 4,
            '04': 4,
            '05': 4,
            '06': 4,
            '07': 4,
            '08': 4,
            '09': 4,
            '10': 6,
          };
          parsed.tables = parsed.tables.map((t) => ({
            ...t,
            capacity: capacityMap[t.number] ?? t.capacity,
          }));
          const extraTables: TableInfo[] = [
            { number: '11', capacity: 6, status: 'Tersedia' },
            { number: '12', capacity: 6, status: 'Tersedia' },
            { number: '13', capacity: 6, status: 'Tersedia' },
            { number: '14', capacity: 6, status: 'Tersedia' },
            { number: '15', capacity: 6, status: 'Tersedia' },
            { number: '16', capacity: 8, status: 'Tersedia' },
            { number: '17', capacity: 10, status: 'Tersedia' },
          ];
          parsed.tables.push(...extraTables);
          shouldSave = true;
        }

        if (!Array.isArray(parsed.categories) || parsed.categories.length === 0) {
          const seen = new Set<string>();
          const initialCats: CategoryItem[] = [];
          for (const name of INITIAL_CATEGORY_NAMES) {
            const key = name.trim().toLowerCase();
            if (!seen.has(key)) {
              seen.add(key);
              initialCats.push({ id: slugifyMenuId(name), name });
            }
          }
          for (const item of parsed.menu) {
            const name = String(item.category || '').trim();
            const key = name.toLowerCase();
            if (name && !seen.has(key)) {
              seen.add(key);
              initialCats.push({ id: slugifyMenuId(name) || `cat-${Date.now()}`, name });
            }
          }
          parsed.categories = initialCats;
          shouldSave = true;
        } else {
          // Ensure any menu category referenced in parsed.menu exists in parsed.categories
          const seen = new Set(parsed.categories.map((c) => c.name.trim().toLowerCase()));
          for (const item of parsed.menu) {
            const name = String(item.category || '').trim();
            const key = name.toLowerCase();
            if (name && !seen.has(key)) {
              seen.add(key);
              parsed.categories.push({ id: slugifyMenuId(name) || `cat-${Date.now()}`, name });
              shouldSave = true;
            }
          }
        }

        if (migrateMenuAndOrders(parsed)) {
          shouldSave = true;
        }

        if (shouldSave) {
          saveState(parsed);
        }
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Could not read persisted POS state, initializing seed data:', err);
  }
  const initial = createInitialState();
  saveState(initial);
  return initial;
}

function saveState(state: PersistedState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist POS state:', err);
  }
}

async function startServer() {
  let state = loadState();

  const activeSessions = new Map<string, { username: string; expiresAt: number }>();
  const failedAttempts = new Map<string, { count: number; resetAt: number }>();
  const authenticatedSockets = new WeakSet<WebSocket>();

  function getAuthConfig() {
    const envUsername = (process.env.CASHIER_USERNAME || '').trim();
    const envPassword = process.env.CASHIER_PASSWORD || '';
    const hasEnvCreds = Boolean(envUsername && envPassword);
    const hasStoredCreds = Boolean(state.cashierAuth?.username && state.cashierAuth?.passwordHash);
    return {
      envUsername,
      envPassword,
      hasEnvCreds,
      hasStoredCreds,
      needsSetup: !hasEnvCreds && !hasStoredCreds,
    };
  }

  function createSession(username: string): string {
    const sessionId = crypto.randomBytes(24).toString('hex');
    const signature = signSessionId(sessionId);
    activeSessions.set(sessionId, {
      username,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    return `${sessionId}.${signature}`;
  }

  function verifySessionToken(token?: string | null): { sessionId: string; username: string } | null {
    if (!token || typeof token !== 'string') return null;
    const dotIdx = token.indexOf('.');
    if (dotIdx <= 0) return null;
    const sessionId = token.slice(0, dotIdx);
    const signature = token.slice(dotIdx + 1);
    const expectedSig = signSessionId(sessionId);
    if (!timingSafeEqualString(signature, expectedSig)) return null;

    const session = activeSessions.get(sessionId);
    if (!session) return null;
    if (session.expiresAt <= Date.now()) {
      activeSessions.delete(sessionId);
      return null;
    }
    return { sessionId, username: session.username };
  }

  function extractBearerToken(req: express.Request): string | null {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    return authHeader.slice('Bearer '.length).trim();
  }

  const requireCashierAuth: express.RequestHandler = (req, res, next) => {
    const token = extractBearerToken(req);
    const verified = verifySessionToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Sesi kasir tidak valid atau telah berakhir. Silakan login kembali.' });
      return;
    }
    next();
  };

  const app = express();
  app.use(express.json({ limit: '10mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(
      request.url || '/',
      `http://${request.headers.host || 'localhost'}`
    ).pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  function broadcast(event: WSEvent) {
    const payload = JSON.stringify(event);
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN && authenticatedSockets.has(client)) {
        client.send(payload);
      }
    });
  }

  wss.on('connection', (ws) => {
    const authTimeout = setTimeout(() => {
      if (!authenticatedSockets.has(ws) && ws.readyState === WebSocket.OPEN) {
        ws.close(4001, 'Authentication timeout');
      }
    }, 5000);

    ws.on('message', (raw) => {
      if (authenticatedSockets.has(ws)) return;
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; token?: string };
        if (msg.type === 'auth') {
          const verified = verifySessionToken(msg.token);
          if (verified) {
            clearTimeout(authTimeout);
            authenticatedSockets.add(ws);
            const syncEvent: WSEvent = { type: 'state:sync', payload: getPublicState(state) };
            ws.send(JSON.stringify(syncEvent));
          } else {
            ws.close(4001, 'Unauthorized');
          }
        }
      } catch {
        ws.close(4001, 'Invalid auth payload');
      }
    });

    ws.on('close', () => clearTimeout(authTimeout));
  });

  // --- Public Health & Auth REST Routes ---

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, clients: wss.clients.size });
  });

  app.get('/api/auth/status', (_req, res) => {
    const cfg = getAuthConfig();
    res.json({ needsSetup: cfg.needsSetup });
  });

  app.post('/api/auth/setup', (req, res) => {
    const cfg = getAuthConfig();
    if (!cfg.needsSetup) {
      res.status(403).json({ error: 'Akun kasir sudah diaktivasi sebelumnya.' });
      return;
    }

    const { username, password } = req.body as { username?: string; password?: string };
    const trimmedUser = (username ?? '').trim();
    const rawPass = password ?? '';

    if (!trimmedUser) {
      res.status(400).json({ error: 'Username kasir wajib diisi.' });
      return;
    }
    if (rawPass.length < 6) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }

    state.cashierAuth = {
      username: trimmedUser,
      passwordHash: hashPassword(rawPass),
    };
    saveState(state);

    const token = createSession(trimmedUser);
    res.status(201).json({ token, username: trimmedUser });
  });

  app.post('/api/auth/login', (req, res) => {
    const clientIp = req.ip || 'unknown';
    const now = Date.now();
    const record = failedAttempts.get(clientIp);
    if (record && record.resetAt > now && record.count >= 10) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan login gagal. Silakan tunggu beberapa menit.',
      });
      return;
    }

    const cfg = getAuthConfig();
    if (cfg.needsSetup) {
      res.status(400).json({ error: 'Akun kasir belum diaktivasi.', needsSetup: true });
      return;
    }

    const { username, password } = req.body as { username?: string; password?: string };
    const inputUser = (username ?? '').trim();
    const inputPass = password ?? '';

    let valid = false;
    let resolvedUsername = '';

    if (cfg.hasEnvCreds) {
      valid =
        timingSafeEqualString(inputUser, cfg.envUsername) &&
        timingSafeEqualString(inputPass, cfg.envPassword);
      resolvedUsername = cfg.envUsername;
    } else if (state.cashierAuth) {
      valid =
        timingSafeEqualString(inputUser, state.cashierAuth.username) &&
        verifyPassword(inputPass, state.cashierAuth.passwordHash);
      resolvedUsername = state.cashierAuth.username;
    }

    if (!valid) {
      const nextCount = record && record.resetAt > now ? record.count + 1 : 1;
      failedAttempts.set(clientIp, {
        count: nextCount,
        resetAt: record && record.resetAt > now ? record.resetAt : now + 5 * 60 * 1000,
      });
      res.status(401).json({ error: 'Username atau password kasir tidak sesuai.' });
      return;
    }

    failedAttempts.delete(clientIp);
    const token = createSession(resolvedUsername);
    res.json({ token, username: resolvedUsername });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    const verified = verifySessionToken(token);
    if (verified) {
      activeSessions.delete(verified.sessionId);
    }
    res.json({ ok: true });
  });

  // Protect all POS operational API routes below
  app.use('/api', requireCashierAuth);

  // --- Protected Cashier REST API Routes ---

  app.get('/api/state', (_req, res) => {
    res.json(getPublicState(state));
  });

  app.get('/api/menu/active', (_req, res) => {
    res.json(state.menu.filter((m) => m.isActive));
  });

  // Public Customer Digital Ordering Endpoint
  app.post('/api/qr-orders', (req, res) => {
    const { tableNumber, items, note, customerName } = req.body as {
      tableNumber?: string;
      items?: Array<{ menuId: string; quantity: number }>;
      note?: string;
      customerName?: string;
    };

    if (!tableNumber || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Nomor meja dan minimal 1 item menu wajib diisi.' });
      return;
    }

    const paddedTable = String(tableNumber).padStart(2, '0');
    let table = state.tables.find((t) => t.number === paddedTable);
    if (!table) {
      table = {
        number: paddedTable,
        capacity: 4,
        status: 'Tersedia',
      };
      state.tables.push(table);
      state.tables.sort((a, b) => Number(a.number) - Number(b.number));
    }

    const orderItems: OrderItem[] = [];
    const unavailableNames: string[] = [];

    for (const reqItem of items) {
      const menuItem = state.menu.find((m) => m.id === reqItem.menuId);
      const qty = Math.max(1, Math.floor(Number(reqItem.quantity) || 1));
      if (!menuItem) {
        unavailableNames.push(reqItem.menuId);
      } else if (!menuItem.isActive) {
        unavailableNames.push(menuItem.name);
      } else {
        orderItems.push({
          menuId: menuItem.id,
          name: menuItem.name,
          price: menuItem.price,
          quantity: qty,
          image: menuItem.image,
        });
      }
    }

    if (unavailableNames.length > 0) {
      res.status(400).json({
        error: `Menu berikut sedang tidak aktif atau tidak tersedia: ${unavailableNames.join(', ')}`,
      });
      return;
    }

    if (orderItems.length === 0) {
      res.status(400).json({ error: 'Menu yang dipilih tidak tersedia atau tidak aktif.' });
      return;
    }

    const seqStr = String(state.orderSequence).padStart(3, '0');
    state.orderSequence += 1;

    const now = new Date();
    const wibTime = formatWibTime(now);
    const totalAmount = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const cleanCustomerName = (customerName ?? '').trim();

    const newOrder: Order = {
      id: `#LN-250501-${seqStr}`,
      tableNumber: paddedTable,
      ...(cleanCustomerName ? { customerName: cleanCustomerName } : {}),
      status: 'Diproses',
      createdAtLabel: `${wibTime} WIB`,
      createdAtIso: now.toISOString(),
      items: orderItems,
      note: (note ?? '').trim(),
      totalAmount,
      isPrinted: false,
    };

    state.orders.unshift(newOrder);
    table.status = 'Sedang digunakan';
    table.activeOrderId = newOrder.id;
    table.cleaningSince = undefined;

    saveState(state);
    broadcast({ type: 'order:created', payload: { order: newOrder, table } });

    res.status(201).json({ order: newOrder, table });
  });

  // Confirm Payment at Cashier
  app.post('/api/orders/:id/confirm-payment', (req, res) => {
    const orderId = decodeURIComponent(req.params.id);
    const { paymentMethod } = req.body as { paymentMethod?: PaymentMethod };

    const order = state.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }

    const nowTime = formatWibTime(new Date());
    order.status = 'Selesai';
    order.paymentMethod = paymentMethod || 'Tunai / Cash';
    order.paidAtLabel = `${nowTime} WIB`;

    const table = state.tables.find((t) => t.number === order.tableNumber);
    if (table && (table.activeOrderId === order.id || table.status === 'Sedang digunakan')) {
      table.status = 'Menunggu Dibersihkan';
      table.activeOrderId = undefined;
      table.cleaningSince = nowTime;
    }

    saveState(state);
    broadcast({ type: 'order:updated', payload: { order, table } });
    res.json({ order, table });
  });

  // Mark one or more orders as printed (kitchen order ticket)
  app.post('/api/orders/mark-printed', (req, res) => {
    const { orderIds } = req.body as { orderIds?: string[] };
    if (!Array.isArray(orderIds) || orderIds.length === 0) {
      res.status(400).json({ error: 'Daftar ID pesanan wajib diisi.' });
      return;
    }

    const nowTime = `${formatWibTime(new Date())} WIB`;
    const updatedOrders: Order[] = [];

    for (const id of orderIds) {
      const order = state.orders.find((o) => o.id === id);
      if (order) {
        order.isPrinted = true;
        order.printedAtLabel = nowTime;
        updatedOrders.push(order);
      }
    }

    if (updatedOrders.length === 0) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }

    saveState(state);
    broadcast({ type: 'orders:printed', payload: updatedOrders });
    res.json({ orders: updatedOrders });
  });

  // Add New Table
  app.post('/api/tables', (req, res) => {
    const { number, capacity } = req.body as { number?: string | number; capacity?: number };
    const nextNum =
      number !== undefined && String(number).trim() !== ''
        ? String(number).trim().padStart(2, '0')
        : String(
            state.tables.reduce((max, t) => Math.max(max, Number(t.number) || 0), 0) + 1
          ).padStart(2, '0');

    if (state.tables.some((t) => t.number === nextNum)) {
      res.status(409).json({ error: `Meja ${nextNum} sudah terdaftar.` });
      return;
    }

    const newTable: TableInfo = {
      number: nextNum,
      capacity: Math.max(1, Math.min(20, Number(capacity) || 4)),
      status: 'Tersedia',
    };

    state.tables.push(newTable);
    state.tables.sort((a, b) => Number(a.number) - Number(b.number));
    saveState(state);
    broadcast({ type: 'table:created', payload: newTable });
    res.status(201).json(newTable);
  });

  // Confirm Table Cleaned
  app.post('/api/tables/:number/confirm-clean', (req, res) => {
    const tableNum = String(req.params.number).padStart(2, '0');
    const table = state.tables.find((t) => t.number === tableNum);
    if (!table) {
      res.status(404).json({ error: 'Meja tidak ditemukan.' });
      return;
    }

    table.status = 'Tersedia';
    table.activeOrderId = undefined;
    table.cleaningSince = undefined;

    saveState(state);
    broadcast({ type: 'table:updated', payload: table });
    res.json(table);
  });

  // Update Table Status manually
  app.patch('/api/tables/:number/status', (req, res) => {
    const tableNum = String(req.params.number).padStart(2, '0');
    const { status } = req.body as { status?: TableStatus };
    const table = state.tables.find((t) => t.number === tableNum);
    if (!table || !status) {
      res.status(400).json({ error: 'Data meja atau status tidak valid.' });
      return;
    }

    table.status = status;
    if (status === 'Tersedia') {
      table.activeOrderId = undefined;
      table.cleaningSince = undefined;
    } else if (status === 'Menunggu Dibersihkan') {
      table.activeOrderId = undefined;
      table.cleaningSince = formatWibTime(new Date());
    }

    saveState(state);
    broadcast({ type: 'table:updated', payload: table });
    res.json(table);
  });

  // Create Menu Item
  app.post('/api/menu', (req, res) => {
    const { name, category, price, description, image, imageUrl, isActive } = req.body as {
      name?: string;
      category?: MenuCategory;
      price?: number;
      description?: string;
      image?: string;
      imageUrl?: string;
      isActive?: boolean;
    };

    if (!name || !category || price === undefined || Number(price) <= 0) {
      res.status(400).json({ error: 'Nama menu, kategori, dan harga wajib diisi.' });
      return;
    }

    const baseSlug = slugifyMenuId(name) || `menu-${Date.now()}`;
    let uniqueId = baseSlug;
    let suffix = 2;
    while (state.menu.some((m) => m.id === uniqueId)) {
      uniqueId = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    const resolvedImage = (image ?? imageUrl ?? '').trim();

    const newItem: MenuItem = {
      id: uniqueId,
      name: name.trim(),
      category,
      price: Math.round(Number(price)),
      image: resolvedImage || '/assets/menu/rice/hainan-rice.jpg',
      description: (description ?? '').trim(),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    };

    state.menu.push(newItem);
    saveState(state);
    broadcast({ type: 'menu:created', payload: newItem });
    res.status(201).json(newItem);
  });

  // Update Menu Item
  app.put('/api/menu/:id', (req, res) => {
    const item = state.menu.find((m) => m.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Menu tidak ditemukan.' });
      return;
    }

    const { name, category, price, description, image, imageUrl, isActive } =
      req.body as Partial<MenuItem> & { imageUrl?: string };
    if (name !== undefined && name.trim()) item.name = name.trim();
    if (category !== undefined) item.category = category;
    if (price !== undefined && Number(price) > 0) item.price = Math.round(Number(price));
    if (description !== undefined) item.description = description.trim();
    const resolvedImage = image ?? imageUrl;
    if (resolvedImage !== undefined && resolvedImage.trim()) item.image = resolvedImage.trim();
    if (isActive !== undefined) item.isActive = Boolean(isActive);

    saveState(state);
    broadcast({ type: 'menu:updated', payload: item });
    res.json(item);
  });

  // Toggle Menu Availability
  app.patch('/api/menu/:id/toggle', (req, res) => {
    const item = state.menu.find((m) => m.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Menu tidak ditemukan.' });
      return;
    }

    item.isActive = !item.isActive;
    saveState(state);
    broadcast({ type: 'menu:updated', payload: item });
    res.json(item);
  });

  // --- Category Management Routes ---
  app.get('/api/categories', (_req, res) => {
    res.json(state.categories);
  });

  app.post('/api/categories', (req, res) => {
    const { name } = req.body as { name?: string };
    const trimmed = (name ?? '').trim();
    if (!trimmed) {
      res.status(400).json({ error: 'Nama kategori wajib diisi.' });
      return;
    }

    if (state.categories.some((c) => c.name.trim().toLowerCase() === trimmed.toLowerCase())) {
      res.status(409).json({ error: `Kategori "${trimmed}" sudah terdaftar.` });
      return;
    }

    const baseSlug = slugifyMenuId(trimmed) || `kategori-${Date.now()}`;
    let uniqueId = baseSlug;
    let suffix = 2;
    while (state.categories.some((c) => c.id === uniqueId)) {
      uniqueId = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    const newCategory: CategoryItem = {
      id: uniqueId,
      name: trimmed,
    };

    state.categories.push(newCategory);
    saveState(state);
    broadcast({ type: 'category:created', payload: newCategory });
    res.status(201).json(newCategory);
  });

  app.put('/api/categories/:id', (req, res) => {
    const category = state.categories.find((c) => c.id === req.params.id);
    if (!category) {
      res.status(404).json({ error: 'Kategori tidak ditemukan.' });
      return;
    }

    const { name } = req.body as { name?: string };
    const trimmed = (name ?? '').trim();
    if (!trimmed) {
      res.status(400).json({ error: 'Nama kategori wajib diisi.' });
      return;
    }

    const duplicate = state.categories.some(
      (c) => c.id !== category.id && c.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({ error: `Kategori "${trimmed}" sudah digunakan.` });
      return;
    }

    const previousName = category.name;
    category.name = trimmed;

    // Cascade category rename to all matching menu items
    for (const item of state.menu) {
      if (item.category.trim().toLowerCase() === previousName.trim().toLowerCase()) {
        item.category = trimmed;
      }
    }

    saveState(state);
    broadcast({ type: 'category:updated', payload: { category, previousName } });
    res.json({ category, previousName });
  });

  app.delete('/api/categories/:id', (req, res) => {
    const index = state.categories.findIndex((c) => c.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Kategori tidak ditemukan.' });
      return;
    }

    const category = state.categories[index];
    const usedCount = state.menu.filter(
      (m) => m.category.trim().toLowerCase() === category.name.trim().toLowerCase()
    ).length;

    if (usedCount > 0) {
      res.status(400).json({
        error: `Kategori "${category.name}" masih digunakan oleh ${usedCount} menu. Ubah atau pindahkan kategori menu tersebut terlebih dahulu.`,
      });
      return;
    }

    state.categories.splice(index, 1);
    saveState(state);
    broadcast({ type: 'category:deleted', payload: category.id });
    res.json({ deletedId: category.id });
  });

  // Generate QR Code DataURL for a specific Table
  app.get('/api/qr-code/:tableNumber', async (req, res) => {
    const tableNum = String(req.params.tableNumber).padStart(2, '0');
    const host = req.get('host') || `localhost:${PORT}`;
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const orderUrl = `${protocol}://${host}/order?table=${tableNum}`;
    try {
      const dataUrl = await QRCode.toDataURL(orderUrl, {
        width: 280,
        margin: 2,
        color: {
          dark: '#2D1B0E',
          light: '#FFFFFF',
        },
      });
      res.json({ tableNumber: tableNum, orderUrl, dataUrl });
    } catch (err) {
      console.error('QR generation failed:', err);
      res.status(500).json({ error: 'Gagal membuat QR Code.' });
    }
  });

  // --- Vite / Static Frontend Serving ---
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        ws: {
          server,
          path: '/vite-ws',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Fortunate Coffee POS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
