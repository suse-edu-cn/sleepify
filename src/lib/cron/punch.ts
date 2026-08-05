import { getAllAutoSleepUsers } from '@/lib/db'
import { isInvalidTokenError } from '@/lib/server/upstream'
import {
    canStartSleep,
    getUpstreamSleepStatus,
    isAutoSleepTime,
    isSleepAlreadyInProgressError,
    parseStoredAutoSleepConfigOrNull,
    shouldPunchToday,
    startSleep,
} from '@/lib/services/sleep'

export const CRON_TIMEZONE = 'Asia/Shanghai'
const AUTO_PUNCH_CONCURRENCY = 5

const WEEKDAY_MAP: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
}

const zonedTimeFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: CRON_TIMEZONE,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
})

type ZonedTimeSnapshot = {
    hour: number
    minute: number
    dayOfWeek: number
}

function getZonedTimeSnapshot(date: Date): ZonedTimeSnapshot {
    const parts = zonedTimeFormatter.formatToParts(date)
    let weekday = ''
    let hour = 0
    let minute = 0

    for (const part of parts) {
        if (part.type === 'weekday') {
            weekday = part.value
        } else if (part.type === 'hour') {
            hour = Number(part.value)
        } else if (part.type === 'minute') {
            minute = Number(part.value)
        }
    }

    return {
        hour,
        minute,
        dayOfWeek: WEEKDAY_MAP[weekday] ?? date.getDay(),
    }
}

async function autoPunchForUser(userId: string, token: string) {
    try {
        const status = await getUpstreamSleepStatus(token)

        if (!canStartSleep(status)) {
            console.log(`[cron] [${userId}] 今日已有打卡记录，跳过`)
            return
        }
    } catch (error) {
        if (isInvalidTokenError(error)) {
            console.log(`[cron] [${userId}] token 已失效，跳过打卡`)
            return
        }
        console.error(`[cron] [${userId}] 检查打卡状态失败:`, error)
        return
    }

    try {
        await startSleep(token)
        console.log(`[cron] [${userId}] 自动打卡成功`)
    } catch (error) {
        if (isInvalidTokenError(error)) {
            console.log(`[cron] [${userId}] token 已失效，打卡失败`)
            return
        }
        if (isSleepAlreadyInProgressError(error)) {
            console.log(`[cron] [${userId}] 已有进行中的睡眠记录，跳过`)
            return
        }
        console.error(`[cron] [${userId}] 自动打卡失败:`, error)
    }
}

export async function autoPunch(now: Date = new Date()) {
    const snapshot = getZonedTimeSnapshot(now)
    const users = getAllAutoSleepUsers()
    const targets: Array<{ userId: string; token: string }> = []

    for (const user of users) {
        const config = parseStoredAutoSleepConfigOrNull(user.auto_sleep)
        if (!config) {
            console.warn(`[cron] [${user.user_id}] 自动打卡配置无效，跳过`)
            continue
        }

        if (!config.enabled || !isAutoSleepTime(config, snapshot.hour, snapshot.minute)) {
            continue
        }

        if (!shouldPunchToday(config, snapshot.dayOfWeek)) {
            console.log(`[cron] [${user.user_id}] ${config.time} 今日不在打卡计划内，跳过`)
            continue
        }

        targets.push({ userId: user.user_id, token: user.token })
    }

    if (targets.length === 0) {
        return
    }

    let cursor = 0
    const workerCount = Math.min(AUTO_PUNCH_CONCURRENCY, targets.length)
    const workers = Array.from({ length: workerCount }, async () => {
        while (cursor < targets.length) {
            const target = targets[cursor++]
            await autoPunchForUser(target.userId, target.token)
        }
    })

    await Promise.allSettled(workers)
}
