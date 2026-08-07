import { setUserAutoSleep } from '@/lib/db'
import { AppError, ErrorCode, isAppError } from '@/lib/errors'
import { getAuthHeader, upstream } from '@/lib/server/upstream'
import { isHttpError } from '@/utils/request'
import type {
    AutoSleepConfig,
    AutoSleepFrequency,
    SleepRankingItem,
    SleepStatusData,
    StartSleepData,
} from '@/types/sleep'
import type {
    UpstreamSleepRankingItem,
    UpstreamSleepStatus,
    UpstreamStartSleep,
} from '@/types/upstream'

export const DEFAULT_AUTO_SLEEP_CONFIG: Readonly<AutoSleepConfig> = {
    enabled: false,
    time: '23:00',
    frequency: 'daily',
    days: [],
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFrequency(value: unknown): value is AutoSleepFrequency {
    return value === 'daily' || value === 'workday' || value === 'custom'
}

function isDaysArray(value: unknown): value is number[] {
    return (
        Array.isArray(value) &&
        value.every(
            (day) => typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6
        )
    )
}

function isValidSleepTime(value: string): boolean {
    return /^2[0-3]:[0-5]\d$/.test(value)
}

/**
 * 校验并规范化自动睡眠配置
 */
export function parseAutoSleepConfig(value: unknown): AutoSleepConfig | null {
    if (!isRecord(value)) {
        return null
    }
    if (
        typeof value.enabled !== 'boolean' ||
        typeof value.time !== 'string' ||
        !isValidSleepTime(value.time) ||
        !isFrequency(value.frequency) ||
        !isDaysArray(value.days)
    ) {
        return null
    }

    return {
        enabled: value.enabled,
        time: value.time,
        frequency: value.frequency,
        days: Array.from(new Set(value.days)).sort((a, b) => a - b),
    }
}

/**
 * 解析存储的自动睡眠配置字符串，无效或缺失时返回 null
 */
export function parseStoredAutoSleepConfigOrNull(raw: string | null): AutoSleepConfig | null {
    if (!raw) {
        return null
    }

    try {
        return parseAutoSleepConfig(JSON.parse(raw))
    } catch {
        return null
    }
}

/**
 * 解析存储的自动睡眠配置字符串，无效或缺失时回退到默认配置
 */
export function parseStoredAutoSleepConfig(raw: string | null): AutoSleepConfig {
    return (
        parseStoredAutoSleepConfigOrNull(raw) ?? {
            ...DEFAULT_AUTO_SLEEP_CONFIG,
            days: [],
        }
    )
}

/**
 * 保存用户的自动睡眠配置
 */
export function saveAutoSleepConfig(userId: string, config: AutoSleepConfig): boolean {
    return setUserAutoSleep(userId, JSON.stringify(config))
}

/**
 * 判断给定星期几是否应触发自动打卡
 */
export function shouldPunchToday(config: AutoSleepConfig, dayOfWeek: number): boolean {
    switch (config.frequency) {
        case 'daily':
            return true
        case 'workday':
            return dayOfWeek >= 1 && dayOfWeek <= 5
        case 'custom':
            return config.days.includes(dayOfWeek)
        default:
            return false
    }
}

/**
 * 判断配置时间是否匹配当前时分
 */
export function isAutoSleepTime(config: AutoSleepConfig, hour: number, minute: number): boolean {
    const [hh, mm] = config.time.split(':').map(Number)
    if (!Number.isInteger(hh) || !Number.isInteger(mm)) {
        return false
    }
    return hour === hh && minute === mm
}

/**
 * 获取上游今日睡眠状态原始数据
 */
export async function getUpstreamSleepStatus(token: string): Promise<UpstreamSleepStatus> {
    const response = await upstream.get<UpstreamSleepStatus>('/sleep/today_status/', {
        headers: getAuthHeader(token),
    })
    return response.data
}

/**
 * 将上游睡眠状态映射为对外 API 响应结构
 */
export function mapSleepStatus(upstreamStatus: UpstreamSleepStatus): SleepStatusData {
    if (upstreamStatus.status === 'IN_PROGRESS') {
        return {
            status: 1,
            start_time: upstreamStatus.start_time,
            planned_end_time: upstreamStatus.planned_end_time,
        }
    }

    return { status: 0 }
}

/**
 * 获取今日睡眠状态（领域格式）
 */
export async function getTodaySleepStatus(token: string): Promise<SleepStatusData> {
    const upstreamStatus = await getUpstreamSleepStatus(token)
    return mapSleepStatus(upstreamStatus)
}

/**
 * 判断上游睡眠状态是否允许发起新的打卡
 */
export function canStartSleep(upstreamStatus: UpstreamSleepStatus | undefined): boolean {
    return upstreamStatus?.status === 'NO_RECORD' || upstreamStatus?.status === 'COMPLETED'
}

/**
 * 发起睡眠打卡
 */
export async function startSleep(token: string): Promise<StartSleepData> {
    try {
        const response = await upstream.post<UpstreamStartSleep>(
            '/sleep/start/',
            {},
            {
                headers: getAuthHeader(token),
            }
        )

        return {
            start_time: response.data.start_time,
            planned_end_time: response.data.planned_end_time,
        }
    } catch (error) {
        if (isSleepAlreadyInProgressError(error)) {
            throw new AppError(ErrorCode.SLEEP_IN_PROGRESS)
        }

        throw error
    }
}

/**
 * 判断错误是否为“已有进行中的睡眠记录”
 */
export function isSleepAlreadyInProgressError(error: unknown): boolean {
    if (isAppError(error) && error.code === ErrorCode.SLEEP_IN_PROGRESS) {
        return true
    }

    return (
        isHttpError(error) &&
        error.status === 400 &&
        (error.data as { error?: string } | undefined)?.error === '已有进行中的睡眠记录'
    )
}

/**
 * 获取睡眠排行榜
 */
export async function getSleepRanking(token: string): Promise<SleepRankingItem[]> {
    const response = await upstream.get<UpstreamSleepRankingItem[]>('/sleep/rankings/', {
        headers: getAuthHeader(token),
    })

    return response.data.map((item) => ({
        id: item.student_id,
        name: item.name,
        class_name: item.class_name,
        weekly_sleep_days: item.weekly_sleep_days,
        monthly_sleep_days: item.monthly_sleep_days,
        max_continuous_days: item.max_continuous_days,
        last_sleep: item.last_sleep,
    }))
}
