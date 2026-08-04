import type { NextRequest } from 'next/server'
import { fail, success } from '@/lib/server/api'
import { authenticateRequest } from '@/lib/server/auth'
import {
    parseAutoSleepConfig,
    parseStoredAutoSleepConfig,
    saveAutoSleepConfig,
} from '@/lib/services/sleep'
import type { AutoSleepConfig } from '@/types/sleep'

export async function GET(request: NextRequest) {
    const auth = authenticateRequest(request)
    if (!auth.ok) {
        return auth.response
    }

    return success<AutoSleepConfig>(parseStoredAutoSleepConfig(auth.user.auto_sleep))
}

export async function POST(request: NextRequest) {
    const auth = authenticateRequest(request)
    if (!auth.ok) {
        return auth.response
    }

    try {
        const body = await request.json()
        const parsedConfig = parseAutoSleepConfig(body)

        if (!parsedConfig) {
            return fail(1005, '请求的内容不符合要求')
        }

        const updated = saveAutoSleepConfig(auth.user.user_id, parsedConfig)
        if (!updated) {
            return fail(1002, '登录状态无效')
        }

        return success<AutoSleepConfig>(parsedConfig)
    } catch {
        return fail(1000, '请求内容错误')
    }
}
