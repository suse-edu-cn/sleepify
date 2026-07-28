import type { NextRequest } from 'next/server'
import { fail, success } from '@/lib/server/api'
import { setUserAutoSleep } from '@/lib/db'
import { authenticateRequest } from '@/lib/server/auth'
import type { AutoSleepConfig, AutoSleepFrequency } from '@/types/sleep'

const DEFAULT_CONFIG: AutoSleepConfig = {
    enabled: false,
    time: '23:00',
    frequency: 'daily',
    days: [],
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFrequency(value: unknown): value is AutoSleepFrequency {
    return value === 'daily' || value === 'workday' || value === 'custom'
}

function isDaysArray(value: unknown): value is number[] {
    return (
        Array.isArray(value) &&
        value.every(
            (day) => typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6
        )
    )
}

function isValidSleepTime(value: string): boolean {
    return /^2[0-3]:[0-5]\d$/.test(value)
}

function parseConfig(value: unknown): AutoSleepConfig | null {
    if (!isRecord(value)) {
        return null
    }
    if (
        typeof value.enabled !== 'boolean' ||
        typeof value.time !== 'string' ||
        !isValidSleepTime(value.time) ||
        !isFrequency(value.frequency) ||
        !isDaysArray(value.days)
    ) {
        return null
    }

    return {
        enabled: value.enabled,
        time: value.time,
        frequency: value.frequency,
        days: Array.from(new Set(value.days)).sort((a, b) => a - b),
    }
}

function parseStoredConfig(raw: string | null): AutoSleepConfig {
    if (!raw) {
        return DEFAULT_CONFIG
    }

    try {
        return parseConfig(JSON.parse(raw)) ?? DEFAULT_CONFIG
    } catch {
        return DEFAULT_CONFIG
    }
}

export async function GET(request: NextRequest) {
    const auth = authenticateRequest(request)
    if (!auth.ok) {
        return auth.response
    }

    return success<AutoSleepConfig>(parseStoredConfig(auth.user.auto_sleep))
}

export async function POST(request: NextRequest) {
    const auth = authenticateRequest(request)
    if (!auth.ok) {
        return auth.response
    }

    try {
        const body = await request.json()
        const parsedConfig = parseConfig(body)

        if (!parsedConfig) {
            return fail(1005, '请求的内容不符合要求')
        }

        const updated = setUserAutoSleep(auth.user.user_id, JSON.stringify(parsedConfig))
        if (!updated) {
            return fail(1002, '登录状态无效')
        }

        return success<AutoSleepConfig>(parsedConfig)
    } catch {
        return fail(1000, '请求内容错误')
    }
}
