'use client'

import type { ReactNode } from 'react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { snackbar } from 'mdui/functions/snackbar.js'
import { ErrorCode } from '@/lib/errors'
import { ApiRequestError, requestApi } from '@/lib/request/client'
import type { CurrentChallenge, PointsRankingItem } from '@/types/points'
import type { SleepRankingItem, SleepStatusData } from '@/types/sleep'
import type { UserInfo } from '@/types/user'

type RefreshOptions = {
    clearBeforeLoad?: boolean
}

type ResourceKey = 'user' | 'sleepStatus' | 'sleepRanking' | 'pointsRanking' | 'challenges'

type RunRefreshParams<T> = {
    key: ResourceKey
    options?: RefreshOptions
    setData: (value: T | null) => void
    setLoading: (value: boolean) => void
    fetcher: () => Promise<T>
    onError?: (error: unknown) => Promise<void> | void
}

type UserStateContextValue = {
    user: UserInfo | null
    userLoading: boolean
    refreshUser: (options?: RefreshOptions) => Promise<UserInfo | null>
    sleepStatus: SleepStatusData | null
    sleepLoading: boolean
    refreshSleepStatus: (options?: RefreshOptions) => Promise<SleepStatusData | null>
    updateSleepStatus: (value: SleepStatusData | null) => void
    sleepRanking: SleepRankingItem[] | null
    sleepRankingLoading: boolean
    refreshSleepRanking: (options?: RefreshOptions) => Promise<SleepRankingItem[] | null>
    pointsRanking: PointsRankingItem[] | null
    pointsRankingLoading: boolean
    refreshPointsRanking: (options?: RefreshOptions) => Promise<PointsRankingItem[] | null>
    challenges: CurrentChallenge[] | null
    challengesLoading: boolean
    refreshChallenges: (options?: RefreshOptions) => Promise<CurrentChallenge[] | null>
    clearUser: () => void
}

const UserStateContext = createContext<UserStateContextValue | null>(null)

export function UserStateProvider({ children }: { children: ReactNode }) {
    const pathname = usePathname()
    const [user, setUser] = useState<UserInfo | null>(null)
    const [userLoading, setUserLoading] = useState(false)
    const [sleepStatus, setSleepStatus] = useState<SleepStatusData | null>(null)
    const [sleepLoading, setSleepLoading] = useState(false)
    const [sleepRanking, setSleepRanking] = useState<SleepRankingItem[] | null>(null)
    const [sleepRankingLoading, setSleepRankingLoading] = useState(false)
    const [pointsRanking, setPointsRanking] = useState<PointsRankingItem[] | null>(null)
    const [pointsRankingLoading, setPointsRankingLoading] = useState(false)
    const [challenges, setChallenges] = useState<CurrentChallenge[] | null>(null)
    const [challengesLoading, setChallengesLoading] = useState(false)
    const initializedRef = useRef(false)
    const sessionVersionRef = useRef(0)
    const inFlightRef = useRef<Partial<Record<ResourceKey, Promise<unknown>>>>({})

    const runRefresh = useCallback(
        <T,>({ key, options, setData, setLoading, fetcher, onError }: RunRefreshParams<T>) => {
            const existing = inFlightRef.current[key] as Promise<T | null> | undefined
            if (existing) {
                return existing
            }

            const version = sessionVersionRef.current
            const clearBeforeLoad = options?.clearBeforeLoad ?? true

            if (clearBeforeLoad) {
                setData(null)
            }

            setLoading(true)

            let task: Promise<T | null> | null = null
            task = (async () => {
                try {
                    const data = await fetcher()
                    if (sessionVersionRef.current === version) {
                        setData(data)
                    }
                    return data
                } catch (error) {
                    if (sessionVersionRef.current === version && onError) {
                        await onError(error)
                    }
                    return null
                } finally {
                    if (inFlightRef.current[key] === task) {
                        delete inFlightRef.current[key]
                    }
                    if (sessionVersionRef.current === version) {
                        setLoading(false)
                    }
                }
            })()

            inFlightRef.current[key] = task
            return task
        },
        []
    )

    const refreshUser = useCallback(
        (options?: RefreshOptions) =>
            runRefresh<UserInfo>({
                key: 'user',
                options,
                setData: setUser,
                setLoading: setUserLoading,
                fetcher: () =>
                    requestApi<UserInfo>({
                        url: '/info',
                        method: 'GET',
                    }),
                onError: async (error) => {
                    if (error instanceof ApiRequestError) {
                        if (error.code === ErrorCode.INVALID_TOKEN) {
                            snackbar({
                                message: '登录状态失效，请重新登录',
                                closeable: true,
                                placement: 'top',
                            })
                        }

                        if (
                            error.code === ErrorCode.UNAUTHENTICATED ||
                            error.code === ErrorCode.INVALID_TOKEN
                        ) {
                            const res = await fetch('/v1/sign/out', { method: 'POST' }).catch(
                                () => null
                            )
                            if (!res) {
                                await fetch('/v1/sign/in', { method: 'DELETE' }).catch(() => {})
                            }
                            window.location.replace('/sign')
                        }
                    }
                },
            }),
        [runRefresh]
    )

    const refreshSleepStatus = useCallback(
        (options?: RefreshOptions) =>
            runRefresh<SleepStatusData>({
                key: 'sleepStatus',
                options,
                setData: setSleepStatus,
                setLoading: setSleepLoading,
                fetcher: () =>
                    requestApi<SleepStatusData>({
                        url: '/sleep/status',
                        method: 'GET',
                    }),
            }),
        [runRefresh]
    )

    const updateSleepStatus = useCallback((value: SleepStatusData | null) => {
        setSleepStatus(value)
    }, [])

    const refreshSleepRanking = useCallback(
        (options?: RefreshOptions) =>
            runRefresh<SleepRankingItem[]>({
                key: 'sleepRanking',
                options,
                setData: setSleepRanking,
                setLoading: setSleepRankingLoading,
                fetcher: () =>
                    requestApi<SleepRankingItem[]>({
                        url: '/sleep/ranking',
                        method: 'GET',
                    }),
            }),
        [runRefresh]
    )

    const refreshPointsRanking = useCallback(
        (options?: RefreshOptions) =>
            runRefresh<PointsRankingItem[]>({
                key: 'pointsRanking',
                options,
                setData: setPointsRanking,
                setLoading: setPointsRankingLoading,
                fetcher: () =>
                    requestApi<PointsRankingItem[]>({
                        url: '/points/ranking',
                        method: 'GET',
                    }),
            }),
        [runRefresh]
    )

    const refreshChallenges = useCallback(
        (options?: RefreshOptions) =>
            runRefresh<CurrentChallenge[]>({
                key: 'challenges',
                options,
                setData: setChallenges,
                setLoading: setChallengesLoading,
                fetcher: () =>
                    requestApi<CurrentChallenge[]>({
                        url: '/points/challenges/current',
                        method: 'GET',
                    }),
            }),
        [runRefresh]
    )

    const clearUser = useCallback(() => {
        sessionVersionRef.current += 1
        initializedRef.current = false
        inFlightRef.current = {}
        setUser(null)
        setUserLoading(false)
        setSleepStatus(null)
        setSleepLoading(false)
        setSleepRanking(null)
        setSleepRankingLoading(false)
        setPointsRanking(null)
        setPointsRankingLoading(false)
        setChallenges(null)
        setChallengesLoading(false)
    }, [])

    useEffect(() => {
        if (pathname === '/sign') {
            initializedRef.current = false
            return
        }

        if (initializedRef.current) {
            return
        }

        initializedRef.current = true

        void Promise.allSettled([
            refreshUser({ clearBeforeLoad: false }),
            refreshSleepStatus({ clearBeforeLoad: false }),
            refreshSleepRanking({ clearBeforeLoad: false }),
            refreshPointsRanking({ clearBeforeLoad: false }),
            refreshChallenges({ clearBeforeLoad: false }),
        ])
    }, [
        pathname,
        refreshChallenges,
        refreshPointsRanking,
        refreshSleepRanking,
        refreshSleepStatus,
        refreshUser,
    ])

    const value = useMemo(
        () => ({
            user,
            userLoading,
            refreshUser,
            sleepStatus,
            sleepLoading,
            refreshSleepStatus,
            updateSleepStatus,
            sleepRanking,
            sleepRankingLoading,
            refreshSleepRanking,
            pointsRanking,
            pointsRankingLoading,
            refreshPointsRanking,
            challenges,
            challengesLoading,
            refreshChallenges,
            clearUser,
        }),
        [
            user,
            userLoading,
            refreshUser,
            sleepStatus,
            sleepLoading,
            refreshSleepStatus,
            updateSleepStatus,
            sleepRanking,
            sleepRankingLoading,
            refreshSleepRanking,
            pointsRanking,
            pointsRankingLoading,
            refreshPointsRanking,
            challenges,
            challengesLoading,
            refreshChallenges,
            clearUser,
        ]
    )

    return <UserStateContext.Provider value={value}>{children}</UserStateContext.Provider>
}

export function useUserState() {
    const context = useContext(UserStateContext)

    if (!context) {
        throw new Error('useUserState 必须在 UserStateProvider 中使用')
    }

    return context
}
