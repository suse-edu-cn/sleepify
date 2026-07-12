export type SleepStatusData =
    | {
          status: 0
      }
    | {
          status: 1
          start_time: string
          planned_end_time: string
      }

export type StartSleepData = {
    start_time: string
    planned_end_time: string
}

export type AutoSleepFrequency = 'daily' | 'workday' | 'custom'

export type AutoSleepConfig = {
    enabled: boolean
    time: string
    frequency: AutoSleepFrequency
    days: number[]
}

export type SleepRankingItem = {
    id: string
    name: string
    class_name: string
    weekly_sleep_days: number
    monthly_sleep_days: number
    max_continuous_days: number
    last_sleep: string
}
