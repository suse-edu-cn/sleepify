import { success } from '@/lib/server/api'
import { withAuth } from '@/lib/server/auth'
import { startSleep } from '@/lib/services/sleep'
import type { StartSleepData } from '@/types/sleep'

const handleStartSleep = withAuth(async (_request, { token }) => {
    const data = await startSleep(token)
    return success<StartSleepData>(data)
})

export const POST = handleStartSleep

// 保留 GET 路由以兼容 Android 应用
export const GET = handleStartSleep
