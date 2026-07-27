import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'
import fs from 'node:fs'
import { generateKeyPair } from '@/lib/crypto/ecc'
import type { AutoSleepUserRecord, UserRecord } from '@/types/user'

const globalForDb = globalThis as typeof globalThis & {
    __sleepifyDb?: DatabaseSync
}

function initDb(): DatabaseSync {
    const dataDir = path.join(process.cwd(), 'data')
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true })
    }

    const dbPath = path.join(dataDir, 'sleepify.db')
    const instance = new DatabaseSync(dbPath)

    instance.exec('PRAGMA busy_timeout = 5000')
    instance.exec('PRAGMA journal_mode = WAL')
    instance.exec('PRAGMA synchronous = NORMAL')

    instance.exec(`
        CREATE TABLE IF NOT EXISTS config (
            key   TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )
    `)

    instance.exec(`
        CREATE TABLE IF NOT EXISTS users (
            user_id    TEXT PRIMARY KEY,
            token      TEXT NOT NULL,
            auto_sleep TEXT,
            active     INTEGER NOT NULL DEFAULT 1
        )
    `)

    instance.exec('CREATE INDEX IF NOT EXISTS idx_users_token ON users (token)')

    const existingKey = instance
        .prepare('SELECT value FROM config WHERE key = ?')
        .get('ecc_private_key') as { value: string } | undefined

    if (!existingKey) {
        const { privateKey, publicKey } = generateKeyPair()
        const insertConfig = instance.prepare(
            'INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)'
        )
        insertConfig.run('ecc_private_key', privateKey)
        insertConfig.run('ecc_public_key', publicKey)
        console.log('[db] ECC 密钥对已生成')
    }

    return instance
}

const db = (globalForDb.__sleepifyDb ??= initDb())

export function getConfig(key: string): string | null {
    const row = db.prepare('SELECT value FROM config WHERE key = ?').get(key) as
        | { value: string }
        | undefined
    return row?.value ?? null
}

export function setConfig(key: string, value: string) {
    db.prepare('INSERT OR REPLACE INTO config (key, value) VALUES (?, ?)').run(key, value)
}

export function removeConfig(key: string) {
    db.prepare('DELETE FROM config WHERE key = ?').run(key)
}

// ---- per-user storage ----

export function upsertUser(userId: string, token: string) {
    db.prepare(
        `INSERT INTO users (user_id, token, active)
         VALUES (?, ?, 1)
         ON CONFLICT(user_id) DO UPDATE SET token = excluded.token, active = 1`
    ).run(userId, token)
}

export function getUser(userId: string) {
    return db.prepare('SELECT * FROM users WHERE user_id = ?').get(userId) as UserRecord | undefined
}

export function getActiveUserByToken(token: string) {
    return db.prepare('SELECT * FROM users WHERE token = ? AND active = 1').get(token) as
        | UserRecord
        | undefined
}

export function getAllAutoSleepUsers() {
    return db
        .prepare('SELECT * FROM users WHERE active = 1 AND auto_sleep IS NOT NULL')
        .all() as AutoSleepUserRecord[]
}

export function setUserAutoSleep(userId: string, config: string): boolean {
    const result = db
        .prepare('UPDATE users SET auto_sleep = ? WHERE user_id = ? AND active = 1')
        .run(config, userId)
    return Number(result.changes) > 0
}

export function getUserAutoSleep(userId: string) {
    const row = db.prepare('SELECT auto_sleep FROM users WHERE user_id = ?').get(userId) as
        | { auto_sleep: string | null }
        | undefined
    return row?.auto_sleep ?? null
}

export function deactivateUserByToken(token: string) {
    db.prepare('UPDATE users SET active = 0 WHERE token = ?').run(token)
}
