import type { NextRequest } from 'next/server'
import { fail, internalError, success } from '@/lib/server/api'
import { getTokenFromRequest } from '@/lib/server/auth'
import { isInvalidTokenError } from '@/lib/server/upstream'
import { isSleepAlreadyInProgressError, startSleep } from '@/lib/services/sleep'
import type { StartSleepData } from '@/types/sleep'

async function handleStartSleep(request: NextRequest) {
    const token = getTokenFromRequest(request)

    if (!token) {
        return fail(1001, '未检测到登录状态')
    }

    try {
        const data = await startSleep(token)
        return success<StartSleepData>(data)
    } catch (error) {
        if (isInvalidTokenError(error)) {
            return fail(1002, '登录状态无效')
        }

        if (isSleepAlreadyInProgressError(error)) {
            return fail(2002, '已有进行中的睡眠记录')
        }

        return internalError()
    }
}

export async function POST(request: NextRequest) {
    return handleStartSleep(request)
}

// 保留 GET 路由以兼容 Android 应用
export async function GET(request: NextRequest) {
    return handleStartSleep(request)
}
