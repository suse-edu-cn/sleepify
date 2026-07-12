import type { NextRequest } from 'next/server'
import { fail, internalError, success } from '@/lib/server/api'
import { authenticateRequest } from '@/lib/server/auth'
import { getAuthHeader, isInvalidTokenError, upstream } from '@/lib/server/upstream'

type UpstreamPointsHistoryItem = {
    change: number
    reason: string
    operator: string
    record_date: string
}

export async function GET(request: NextRequest) {
    const auth = authenticateRequest(request)
    if (!auth.ok) {
        return auth.response
    }

    try {
        const upstreamResponse = await upstream.get<UpstreamPointsHistoryItem[]>(
            `/students/${encodeURIComponent(auth.user.user_id)}/points/`,
            {
                headers: getAuthHeader(auth.token),
            }
        )

        return success(
            upstreamResponse.data.map((item) => ({
                change: item.change,
                reason: item.reason,
                operator: item.operator,
                record_date: item.record_date,
            }))
        )
    } catch (error) {
        if (isInvalidTokenError(error)) {
            return fail(1002, '登录状态无效')
        }

        return internalError()
    }
}
