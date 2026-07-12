export type ChallengeStatus = 'active' | 'closed' | 'progressing' | 'expired'

export type Challenge = {
    id: number
    name: string
    description: string
    is_onetime: boolean
    points: number
    duration: number
    end_time: string | null
    status: ChallengeStatus
}

export type ChallengeDetail = Challenge & {
    is_repeatable: boolean
    is_include_weekends: boolean
}

export type CurrentChallenge = {
    id: number
    name: string
    is_onetime: boolean
    points: number
    duration: number
    start_date: string
    end_date: string | null
    completed_date: string | null
    status: string
}

export type PointsHistoryItem = {
    change: number
    reason: string
    operator: string
    record_date: string
}

export type PointsRankingItem = {
    id: string
    name: string
    class_name: string
    points: number
}
