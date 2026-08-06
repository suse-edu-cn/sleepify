import { success } from '@/lib/server/api'
import { withAuth } from '@/lib/server/auth'
import { getTodaySleepStatus } from '@/lib/services/sleep'
import type { SleepStatusData } from '@/types/sleep'

export const GET = withAuth(async (_request, { token }) => {
    const data = await getTodaySleepStatus(token)
    return success<SleepStatusData>(data)
})
