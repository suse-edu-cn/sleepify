import { success } from '@/lib/server/api'
import { withAuth } from '@/lib/server/auth'
import { getAuthHeader, upstream } from '@/lib/server/upstream'
import type { PointsRankingItem } from '@/types/points'
import type { UpstreamPointsRankingItem } from '@/types/upstream'

export const GET = withAuth(async (_request, { token }) => {
    const upstreamResponse = await upstream.get<UpstreamPointsRankingItem[]>(
        '/leaderboard/current-points/',
        {
            headers: getAuthHeader(token),
        }
    )

    return success<PointsRankingItem[]>(upstreamResponse.data)
})
