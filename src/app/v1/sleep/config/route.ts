import { fail, success } from '@/lib/server/api'
import { getConfig, setConfig, getUserAutoSleep, setUserAutoSleep } from '@/lib/db'

type Frequency = 'daily' | 'workday' | 'custom'

type AutoSleepConfig = {
    enabled: boolean
    time: string
    frequency: Frequency
    days: number[]
}

const DEFAULT_CONFIG: AutoSleepConfig = {
    enabled: false,
    time: '23:00',
    frequency: 'daily',
    days: [],
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFrequency(value: unknown): value is Frequency {
    return value === 'daily' || value === 'workday' || value === 'custom'
}

function isDaysArray(value: unknown): value is number[] {
    return (
        Array.isArray(value) &&
        value.every((day) => typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6)
    )
}

function parseConfig(value: unknown): AutoSleepConfig | null {
    if (!isRecord(value)) {
        return null
    }
    if (
        typeof value.enabled !== 'boolean' ||
        typeof value.time !== 'string' ||
        !/^\d{2}:\d{2}$/.test(value.time) ||
        !isFrequency(value.frequency) ||
        !isDaysArray(value.days)
    ) {
        return null
    }

    return {
        enabled: value.enabled,
        time: value.time,
        frequency: value.frequency,
        days: [...value.days],
    }
}

function readCookie(rawCookie: string | null, key: string) {
    if (!rawCookie) return null
    return (
        rawCookie
            .split(';')
            .map((item) => item.trim())
            .find((item) => item.startsWith(`${key}=`))
            ?.replace(`${key}=`, '') ?? null
    )
}

function getConfigForUser(userId: string | null) {
    if (userId) {
        const raw = getUserAutoSleep(userId)
        if (raw) {
            try {
                return JSON.parse(raw)
            } catch {
                return DEFAULT_CONFIG
            }
        }
        return DEFAULT_CONFIG
    }

    const raw = getConfig('auto_sleep')
    if (!raw) return DEFAULT_CONFIG
    try {
        return JSON.parse(raw)
    } catch {
        return DEFAULT_CONFIG
    }
}

export async function GET(request: Request) {
    const userId = readCookie(request.headers.get('cookie'), 'id')
    return success(getConfigForUser(userId))
}

export async function POST(request: Request) {
    try {
        const body = await request.json()
        const parsedConfig = parseConfig(body)

        if (!parsedConfig) {
            return fail(1005, '请求的内容不符合要求')
        }

        const userId = readCookie(request.headers.get('cookie'), 'id')
        const serialized = JSON.stringify(parsedConfig)

        if (userId) {
            setUserAutoSleep(userId, serialized)
        } else {
            setConfig('auto_sleep', serialized)
        }

        return success(parsedConfig)
    } catch {
        return fail(1000, '请求内容错误')
    }
}
