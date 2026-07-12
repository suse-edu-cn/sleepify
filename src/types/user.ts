export type UserInfo = {
    id: string
    number: string
    class: string
    qq: string
    points: number
}

export type UserRecord = {
    user_id: string
    token: string
    auto_sleep: string | null
    active: number
}

export type AutoSleepUserRecord = Omit<UserRecord, 'auto_sleep'> & {
    auto_sleep: string
}
