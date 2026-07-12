export type UpstreamLoginResponse = {
    token: string
    user: {
        student_data: {
            id: string
        }
    }
}

export type UpstreamInfoData = {
    student_number: string
    class_name: string
    qq: string
    points: number
}

export type UpstreamChallenge = {
    id: number
    name: string
    description: string
    challenge_type: string
    points: number
    duration_days: number
    end_date: string | null
    is_active: boolean
}

export type UpstreamChallengeDetail = UpstreamChallenge & {
    is_repeatable: boolean
    include_weekends: boolean
}

export type UpstreamStudentChallenge = {
    challenge: number
    challenge_type: string
    challenge_name: string
    challenge_points: number
    challenge_duration: number
    challenge_end_date: string | null
    status: string
    start_date: string
    completed_at: string | null
}

export type UpstreamJoinResponse = {
    detail: string
}

export type UpstreamPointsHistoryItem = {
    change: number
    reason: string
    operator: string
    record_date: string
}

export type UpstreamPointsRankingItem = {
    id: string
    name: string
    class_name: string
    points: number
}

export type UpstreamSleepRankingItem = {
    student_id: string
    name: string
    class_name: string
    weekly_sleep_days: number
    monthly_sleep_days: number
    max_continuous_days: number
    last_sleep: string
}

export type UpstreamSleepStatus =
    | {
          status: 'NO_RECORD' | 'COMPLETED'
      }
    | {
          start_time: string
          end_time: string | null
          planned_end_time: string
          status: 'IN_PROGRESS'
      }

export type UpstreamStartSleep = {
    start_time: string
    end_time: string | null
    planned_end_time: string
    status: 'IN_PROGRESS'
}
