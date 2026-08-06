import { success } from '@/lib/server/api'
import { withAuth } from '@/lib/server/auth'
import { getAuthHeader, upstream } from '@/lib/server/upstream'
import type { PointsHistoryItem } from '@/types/points'
import type { UpstreamPointsHistoryItem } from '@/types/upstream'

export const GET = withAuth(async (_request, { user, token }) => {
    const upstreamResponse = await upstream.get<UpstreamPointsHistoryItem[]>(
        `/students/${encodeURIComponent(user.user_id)}/points/`,
        {
            headers: getAuthHeader(token),
        }
    )

    return success<PointsHistoryItem[]>(
        upstreamResponse.data.map((item) => ({
            change: item.change,
            reason: item.reason,
            operator: item.operator,
            record_date: item.record_date,
        }))
    )
})
