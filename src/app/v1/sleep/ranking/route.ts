import type { NextRequest } from 'next/server'
import { fail, internalError, success } from '@/lib/server/api'
import { getTokenFromRequest } from '@/lib/server/auth'
import { isInvalidTokenError } from '@/lib/server/upstream'
import { getSleepRanking } from '@/lib/services/sleep'
import type { SleepRankingItem } from '@/types/sleep'

export async function GET(request: NextRequest) {
    const token = getTokenFromRequest(request)

    if (!token) {
        return fail(1001, '未检测到登录状态')
    }

    try {
        const data = await getSleepRanking(token)
        return success<SleepRankingItem[]>(data)
    } catch (error) {
        if (isInvalidTokenError(error)) {
            return fail(1002, '登录状态无效')
        }

        return internalError()
    }
}
