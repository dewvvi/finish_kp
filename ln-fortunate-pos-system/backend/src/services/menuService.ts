import { pool, withTransaction } from '../db/pool.js';
import type { CategoryItem, MenuItem } from '../types/pos.js';
import { slugifyId } from '../utils/crypto.js';

interface CategoryRow {
  id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
}

interface MenuRow {
  id: string;
  category_id: string;
  category_name: string;
  name: string;
  short_name: string | null;
  description: string;
  price: number;
  image_url: string;
  tag: 'Favorit' | 'Baru' | 'Rekomendasi' | null;
  calories: string | null;
  is_active: boolean;
  is_deleted: boolean;
}

function mapMenuRow(row: MenuRow): MenuItem {
  return {
    id: row.id,
    name: row.name,
    shortName: row.short_name ?? undefined,
    category: row.category_name,
    price: row.price,
    image: row.image_url,
    description: row.description,
    isActive: row.is_active,
    tag: row.tag ?? undefined,
    calories: row.calories ?? undefined,
  };
}

export async function listCategories(): Promise<CategoryItem[]> {
  const { rows } = await pool.query<CategoryRow>(
    `SELECT id, name, sort_order, is_active
     FROM categories
     WHERE is_active = TRUE
     ORDER BY sort_order ASC, name ASC`
  );
  return rows.map((r) => ({ id: r.id, name: r.name }));
}

export async function listAllMenus(onlyActive = false): Promise<MenuItem[]> {
  const { rows } = await pool.query<MenuRow>(
    `SELECT m.*, c.name AS category_name
     FROM menus m
     JOIN categories c ON c.id = m.category_id
     WHERE m.is_deleted = FALSE
       AND ($1::boolean = FALSE OR (m.is_active = TRUE AND c.is_active = TRUE))
     ORDER BY c.sort_order ASC, m.name ASC`,
    [onlyActive]
  );
  return rows.map(mapMenuRow);
}

export async function createCategory(name: string): Promise<CategoryItem> {
  const trimmed = name.trim();
  if (!trimmed) {
    throw Object.assign(new Error('Nama kategori wajib diisi.'), { statusCode: 400 });
  }

  return withTransaction(async (client) => {
    const dup = await client.query(
      `SELECT 1 FROM categories WHERE LOWER(name) = LOWER($1)`,
      [trimmed]
    );
    if (dup.rowCount && dup.rowCount > 0) {
      throw Object.assign(new Error(`Kategori "${trimmed}" sudah terdaftar.`), {
        statusCode: 409,
      });
    }

    const baseSlug = slugifyId(trimmed) || `kategori-${Date.now()}`;
    let uniqueId = baseSlug;
    let suffix = 2;
    while (true) {
      const check = await client.query(`SELECT 1 FROM categories WHERE id = $1`, [
        uniqueId,
      ]);
      if (!check.rowCount) break;
      uniqueId = `${baseSlug}-${suffix++}`;
    }

    const maxSort = await client.query<{ max: number }>(
      `SELECT COALESCE(MAX(sort_order), 0) AS max FROM categories`
    );
    const nextOrder = (maxSort.rows[0]?.max ?? 0) + 1;

    await client.query(
      `INSERT INTO categories (id, name, sort_order, is_active)
       VALUES ($1, $2, $3, TRUE)`,
      [uniqueId, trimmed, nextOrder]
    );

    return { id: uniqueId, name: trimmed };
  });
}

export async function updateCategory(
  id: string,
  newName: string
): Promise<{ category: CategoryItem; previousName: string }> {
  const trimmed = newName.trim();
  if (!trimmed) {
    throw Object.assign(new Error('Nama kategori wajib diisi.'), { statusCode: 400 });
  }

  return withTransaction(async (client) => {
    const existing = await client.query<CategoryRow>(
      `SELECT * FROM categories WHERE id = $1 FOR UPDATE`,
      [id]
    );
    if (!existing.rowCount) {
      throw Object.assign(new Error('Kategori tidak ditemukan.'), { statusCode: 404 });
    }

    const dup = await client.query(
      `SELECT 1 FROM categories WHERE LOWER(name) = LOWER($1) AND id <> $2`,
      [trimmed, id]
    );
    if (dup.rowCount && dup.rowCount > 0) {
      throw Object.assign(new Error(`Kategori "${trimmed}" sudah digunakan.`), {
        statusCode: 409,
      });
    }

    const previousName = existing.rows[0].name;
    await client.query(`UPDATE categories SET name = $1 WHERE id = $2`, [trimmed, id]);

    return { category: { id, name: trimmed }, previousName };
  });
}

export async function deleteCategory(id: string): Promise<string> {
  return withTransaction(async (client) => {
    const existing = await client.query<CategoryRow>(
      `SELECT * FROM categories WHERE id = $1 FOR UPDATE`,
      [id]
    );
    if (!existing.rowCount) {
      throw Object.assign(new Error('Kategori tidak ditemukan.'), { statusCode: 404 });
    }

    const used = await client.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM menus
       WHERE category_id = $1 AND is_deleted = FALSE`,
      [id]
    );
    const usedCount = Number(used.rows[0]?.count || '0');
    if (usedCount > 0) {
      throw Object.assign(
        new Error(
          `Kategori "${existing.rows[0].name}" masih digunakan oleh ${usedCount} menu. Pindahkan kategori menu tersebut terlebih dahulu.`
        ),
        { statusCode: 400 }
      );
    }

    await client.query(`DELETE FROM categories WHERE id = $1`, [id]);
    return id;
  });
}

export async function createMenuItem(input: {
  name: string;
  category: string;
  price: number;
  description?: string;
  image?: string;
  imageUrl?: string;
  isActive?: boolean;
  shortName?: string;
  tag?: 'Favorit' | 'Baru' | 'Rekomendasi';
  calories?: string;
}): Promise<MenuItem> {
  if (!input.name?.trim() || !input.category?.trim() || Number(input.price) <= 0) {
    throw Object.assign(new Error('Nama menu, kategori, dan harga wajib diisi.'), {
      statusCode: 400,
    });
  }

  return withTransaction(async (client) => {
    let catRes = await client.query<{ id: string; name: string }>(
      `SELECT id, name FROM categories WHERE LOWER(name) = LOWER($1) OR id = $1 LIMIT 1`,
      [input.category.trim()]
    );

    if (!catRes.rowCount) {
      const newCatId = slugifyId(input.category) || `cat-${Date.now()}`;
      catRes = await client.query(
        `INSERT INTO categories (id, name, sort_order, is_active)
         VALUES ($1, $2, 99, TRUE)
         RETURNING id, name`,
        [newCatId, input.category.trim()]
      );
    }

    const category = catRes.rows[0];
    const baseSlug = slugifyId(input.name) || `menu-${Date.now()}`;
    let uniqueId = baseSlug;
    let suffix = 2;
    while (true) {
      const check = await client.query(`SELECT 1 FROM menus WHERE id = $1`, [uniqueId]);
      if (!check.rowCount) break;
      uniqueId = `${baseSlug}-${suffix++}`;
    }

    const resolvedImage =
      (input.image ?? input.imageUrl ?? '').trim() ||
      '/assets/menu/rice/hainan-rice.jpg';

    await client.query(
      `INSERT INTO menus
        (id, category_id, name, short_name, description, price, image_url, tag, calories, is_active, is_deleted)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, FALSE)`,
      [
        uniqueId,
        category.id,
        input.name.trim(),
        input.shortName?.trim() || null,
        (input.description ?? '').trim(),
        Math.round(Number(input.price)),
        resolvedImage,
        input.tag ?? null,
        input.calories?.trim() || null,
        input.isActive !== undefined ? Boolean(input.isActive) : true,
      ]
    );

    return {
      id: uniqueId,
      name: input.name.trim(),
      shortName: input.shortName?.trim() || undefined,
      category: category.name,
      price: Math.round(Number(input.price)),
      image: resolvedImage,
      description: (input.description ?? '').trim(),
      isActive: input.isActive !== undefined ? Boolean(input.isActive) : true,
      tag: input.tag,
      calories: input.calories?.trim() || undefined,
    };
  });
}

export async function updateMenuItem(
  id: string,
  updates: Partial<MenuItem> & { imageUrl?: string }
): Promise<MenuItem> {
  return withTransaction(async (client) => {
    const existingRes = await client.query<MenuRow>(
      `SELECT m.*, c.name AS category_name
       FROM menus m
       JOIN categories c ON c.id = m.category_id
       WHERE m.id = $1 AND m.is_deleted = FALSE
       FOR UPDATE OF m`,
      [id]
    );
    if (!existingRes.rowCount) {
      throw Object.assign(new Error('Menu tidak ditemukan.'), { statusCode: 404 });
    }
    const current = existingRes.rows[0];

    let categoryId = current.category_id;
    let categoryName = current.category_name;
    if (updates.category !== undefined && updates.category.trim()) {
      const catRes = await client.query<{ id: string; name: string }>(
        `SELECT id, name FROM categories WHERE LOWER(name) = LOWER($1) OR id = $1 LIMIT 1`,
        [updates.category.trim()]
      );
      if (catRes.rowCount) {
        categoryId = catRes.rows[0].id;
        categoryName = catRes.rows[0].name;
      }
    }

    const nextName =
      updates.name !== undefined && updates.name.trim()
        ? updates.name.trim()
        : current.name;
    const nextPrice =
      updates.price !== undefined && Number(updates.price) > 0
        ? Math.round(Number(updates.price))
        : current.price;
    const nextDesc =
      updates.description !== undefined
        ? updates.description.trim()
        : current.description;
    const rawImg = updates.image ?? updates.imageUrl;
    const nextImage =
      rawImg !== undefined && rawImg.trim() ? rawImg.trim() : current.image_url;
    const nextActive =
      updates.isActive !== undefined ? Boolean(updates.isActive) : current.is_active;

    await client.query(
      `UPDATE menus
       SET category_id = $1,
           name = $2,
           description = $3,
           price = $4,
           image_url = $5,
           is_active = $6,
           updated_at = NOW()
       WHERE id = $7`,
      [categoryId, nextName, nextDesc, nextPrice, nextImage, nextActive, id]
    );

    return {
      id,
      name: nextName,
      shortName: current.short_name ?? undefined,
      category: categoryName,
      price: nextPrice,
      image: nextImage,
      description: nextDesc,
      isActive: nextActive,
      tag: current.tag ?? undefined,
      calories: current.calories ?? undefined,
    };
  });
}

export async function toggleMenuAvailability(id: string): Promise<MenuItem> {
  const { rows } = await pool.query<{ is_active: boolean }>(
    `SELECT is_active FROM menus WHERE id = $1 AND is_deleted = FALSE`,
    [id]
  );
  if (!rows.length) {
    throw Object.assign(new Error('Menu tidak ditemukan.'), { statusCode: 404 });
  }
  return updateMenuItem(id, { isActive: !rows[0].is_active });
}

export async function softDeleteMenuItem(id: string): Promise<string> {
  const res = await pool.query(
    `UPDATE menus SET is_deleted = TRUE, is_active = FALSE, updated_at = NOW()
     WHERE id = $1 AND is_deleted = FALSE`,
    [id]
  );
  if (!res.rowCount) {
    throw Object.assign(new Error('Menu tidak ditemukan.'), { statusCode: 404 });
  }
  return id;
}
