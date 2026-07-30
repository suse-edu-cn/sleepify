import type { NextRequest } from 'next/server'
import { fail, internalError, success } from '@/lib/server/api'
import { getTokenFromRequest } from '@/lib/server/auth'
import { getAuthHeader, isInvalidTokenError, upstream } from '@/lib/server/upstream'
import type { PointsRankingItem } from '@/types/points'
import type { UpstreamPointsRankingItem } from '@/types/upstream'

export async function GET(request: NextRequest) {
    const token = getTokenFromRequest(request)

    if (!token) {
        return fail(1001, '未检测到登录状态')
    }

    try {
        const upstreamResponse = await upstream.get<UpstreamPointsRankingItem[]>(
            '/leaderboard/current-points/',
            {
                headers: getAuthHeader(token),
            }
        )

        return success<PointsRankingItem[]>(upstreamResponse.data)
    } catch (error) {
        if (isInvalidTokenError(error)) {
            return fail(1002, '登录状态无效')
        }

        return internalError()
    }
}
