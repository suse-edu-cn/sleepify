import cron from 'node-cron'
import { autoPunch, CRON_TIMEZONE } from './punch'

const globalForCron = globalThis as typeof globalThis & {
    __sleepifyCronInitialized?: boolean
}

export function initCron() {
    if (globalForCron.__sleepifyCronInitialized) {
        return
    }

    globalForCron.__sleepifyCronInitialized = true

    cron.schedule(
        '* 20-23 * * *',
        (context) => {
            void autoPunch(context.date)
        },
        {
            timezone: CRON_TIMEZONE,
        }
    )

    console.log(`[cron] 自动睡眠打卡任务已注册 (timezone: ${CRON_TIMEZONE})`)
}
