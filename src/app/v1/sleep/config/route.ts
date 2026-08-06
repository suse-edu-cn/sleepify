import { AppError, ErrorCode } from '@/lib/errors'
import { success } from '@/lib/server/api'
import { withAuth } from '@/lib/server/auth'
import {
    parseAutoSleepConfig,
    parseStoredAutoSleepConfig,
    saveAutoSleepConfig,
} from '@/lib/services/sleep'
import type { AutoSleepConfig } from '@/types/sleep'

export const GET = withAuth((_request, { user }) => {
    return success<AutoSleepConfig>(parseStoredAutoSleepConfig(user.auto_sleep))
})

export const POST = withAuth(async (request, { user }) => {
    const body = await request.json().catch(() => {
        throw new AppError(ErrorCode.BAD_REQUEST)
    })

    const parsedConfig = parseAutoSleepConfig(body)
    if (!parsedConfig) {
        throw new AppError(ErrorCode.INVALID_PAYLOAD)
    }

    const updated = saveAutoSleepConfig(user.user_id, parsedConfig)
    if (!updated) {
        throw new AppError(ErrorCode.INVALID_TOKEN)
    }

    return success<AutoSleepConfig>(parsedConfig)
})
