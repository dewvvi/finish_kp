import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from './pool.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export async function runMigrations() {
    const migrationsDir = path.resolve(__dirname, '../../migrations');
    const files = fs
        .readdirSync(migrationsDir)
        .filter((f) => f.endsWith('.sql'))
        .sort();
    for (const file of files) {
        const sqlPath = path.join(migrationsDir, file);
        const sql = fs.readFileSync(sqlPath, 'utf-8');
        console.log(`[Migrate] Running ${file}...`);
        await pool.query(sql);
    }
    console.log('[Migrate] All migrations completed successfully.');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    runMigrations()
        .then(() => pool.end())
        .catch((err) => {
        console.error('[Migrate] Failed:', err);
        process.exit(1);
    });
}
