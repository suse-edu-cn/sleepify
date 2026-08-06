import { success } from '@/lib/server/api'
import { withAuth } from '@/lib/server/auth'
import { getSleepRanking } from '@/lib/services/sleep'
import type { SleepRankingItem } from '@/types/sleep'

export const GET = withAuth(async (_request, { token }) => {
    const data = await getSleepRanking(token)
    return success<SleepRankingItem[]>(data)
})
