import type { NextRequest } from 'next/server'
import { fail, internalError, success } from '@/lib/server/api'
import { getTokenFromRequest } from '@/lib/server/auth'
import { getAuthHeader, isInvalidTokenError, upstream } from '@/lib/server/upstream'
import type { SleepRankingItem } from '@/types/sleep'
import type { UpstreamSleepRankingItem } from '@/types/upstream'

export async function GET(request: NextRequest) {
    const token = getTokenFromRequest(request)

    if (!token) {
        return fail(1001, '未检测到登录状态')
    }

    try {
        const upstreamResponse = await upstream.get<UpstreamSleepRankingItem[]>(
            '/sleep/rankings/',
            {
                headers: getAuthHeader(token),
            }
        )

        return success<SleepRankingItem[]>(
            upstreamResponse.data.map((item) => ({
                id: item.student_id,
                name: item.name,
                class_name: item.class_name,
                weekly_sleep_days: item.weekly_sleep_days,
                monthly_sleep_days: item.monthly_sleep_days,
                max_continuous_days: item.max_continuous_days,
                last_sleep: item.last_sleep,
            }))
        )
    } catch (error) {
        if (isInvalidTokenError(error)) {
            return fail(1002, '登录状态无效')
        }

        return internalError()
    }
}
