#!/usr/bin/env node
/**
 * Decrypt and optionally restore an AES-256-GCM encrypted Mizan backup file
 * downloaded from GET /api/admin/backup.
 *
 * Usage (dry-run verification only — safe, makes no DB writes):
 *   BACKUP_ENCRYPTION_KEY=... node scripts/restore-backup.mjs path/to/mizan-backup.enc.json
 *
 * Usage (apply restore into PostgreSQL DATABASE_URL in a single transaction):
 *   DATABASE_URL=... BACKUP_ENCRYPTION_KEY=... node scripts/restore-backup.mjs path/to/mizan-backup.enc.json --apply
 *
 * Note: If BACKUP_ENCRYPTION_KEY was not set during export, pass SESSION_SECRET instead.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { promisify } from 'node:util';
import pg from 'pg';

const scryptAsync = promisify(crypto.scrypt);

async function main() {
  const args = process.argv.slice(2);
  const filePath = args.find((a) => !a.startsWith('--'));
  const applyMode = args.includes('--apply');

  if (!filePath) {
    console.error('Usage: node scripts/restore-backup.mjs <backup.enc.json> [--apply]');
    process.exit(1);
  }

  const secret = (process.env.BACKUP_ENCRYPTION_KEY || process.env.SESSION_SECRET || '').trim();
  if (secret.length < 16) {
    console.error('Set BACKUP_ENCRYPTION_KEY (or SESSION_SECRET) matching the server key.');
    process.exit(1);
  }

  const envelope = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  if (envelope?.format !== 'mizan-encrypted-backup-v1' || envelope?.alg !== 'aes-256-gcm') {
    console.error('Unsupported backup file format.');
    process.exit(1);
  }

  const salt = Buffer.from(envelope.salt, 'base64');
  const iv = Buffer.from(envelope.iv, 'base64');
  const authTag = Buffer.from(envelope.authTag, 'base64');
  const ciphertext = Buffer.from(envelope.ciphertext, 'base64');

  const key = await scryptAsync(secret, salt, 32);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf-8');
  const payload = JSON.parse(plaintext);

  console.log('Decryption and integrity verification succeeded.');
  console.log('Exported at:', payload.exportedAt);
  console.log('Counts:', payload.counts);

  if (!applyMode) {
    console.log('Dry-run complete (no database changes made). Pass --apply with DATABASE_URL to restore.');
    return;
  }

  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  if (!databaseUrl) {
    console.error('DATABASE_URL is required with --apply.');
    process.exit(1);
  }

  const isInternal =
    databaseUrl.includes('railway.internal') ||
    databaseUrl.includes('localhost') ||
    databaseUrl.includes('127.0.0.1');
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: isInternal ? false : { rejectUnauthorized: true },
  });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const t = payload.tables || {};

    for (const u of t.grid_users || []) {
      await client.query(
        `INSERT INTO grid_users
         (email, name, picture, provider, password_hash, plan, plan_expires_at, session_version, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (email) DO UPDATE SET
           name = EXCLUDED.name,
           picture = EXCLUDED.picture,
           provider = EXCLUDED.provider,
           password_hash = EXCLUDED.password_hash,
           plan = EXCLUDED.plan,
           plan_expires_at = EXCLUDED.plan_expires_at,
           session_version = GREATEST(grid_users.session_version, EXCLUDED.session_version),
           updated_at = EXCLUDED.updated_at`,
        [
          u.email,
          u.name,
          u.picture || '',
          u.provider || 'email',
          u.password_hash || null,
          u.plan || 'none',
          u.plan_expires_at || null,
          Number(u.session_version || 1),
          u.created_at || new Date().toISOString(),
          u.updated_at || new Date().toISOString(),
        ]
      );
    }

    for (const p of t.grid_projects || []) {
      await client.query(
        `INSERT INTO grid_projects (id, owner_email, data, updated_at)
         VALUES ($1, $2, $3::jsonb, $4)
         ON CONFLICT (id) DO UPDATE SET
           owner_email = EXCLUDED.owner_email,
           data = EXCLUDED.data,
           updated_at = EXCLUDED.updated_at`,
        [p.id, p.owner_email, JSON.stringify(p.data), p.updated_at || new Date().toISOString()]
      );
    }

    for (const pay of t.grid_payments || []) {
      await client.query(
        `INSERT INTO grid_payments
         (payment_id, user_email, plan, amount_halalas, currency, status, mode, verified_by_server, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (payment_id) DO NOTHING`,
        [
          pay.payment_id,
          pay.user_email,
          pay.plan,
          pay.amount_halalas,
          pay.currency || 'SAR',
          pay.status,
          pay.mode || 'live',
          Boolean(pay.verified_by_server),
          pay.created_at || new Date().toISOString(),
        ]
      );
    }

    for (const u of t.grid_ai_usage || []) {
      if (!u.user_email || !u.period_key) continue;
      await client.query(
        `INSERT INTO grid_ai_usage (user_email, period_key, used_count, updated_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_email, period_key) DO UPDATE SET
           used_count = GREATEST(grid_ai_usage.used_count, EXCLUDED.used_count),
           updated_at = EXCLUDED.updated_at`,
        [u.user_email, u.period_key, Number(u.used_count || 0), u.updated_at || new Date().toISOString()]
      );
    }

    for (const f of t.grid_feedback || []) {
      await client.query(
        `INSERT INTO grid_feedback (id, user_email, project_id, project_name, rating, comment, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id) DO NOTHING`,
        [
          f.id,
          f.user_email,
          f.project_id,
          f.project_name || '',
          f.rating,
          f.comment || '',
          f.created_at || new Date().toISOString(),
        ]
      );
    }

    for (const c of t.grid_contacts || []) {
      await client.query(
        `INSERT INTO grid_contacts (id, name, email, message, created_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO NOTHING`,
        [c.id, c.name, c.email, c.message, c.created_at || new Date().toISOString()]
      );
    }

    await client.query('COMMIT');
    console.log('Database restore committed successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Restore failed and was rolled back:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Failed to process backup:', err.message || err);
  process.exit(1);
});
