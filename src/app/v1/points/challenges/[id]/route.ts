import { AppError, ErrorCode } from '@/lib/errors'
import { success } from '@/lib/server/api'
import { withAuth } from '@/lib/server/auth'
import { getAuthHeader, upstream } from '@/lib/server/upstream'
import { isHttpError } from '@/utils/request'
import type { ChallengeDetail, ChallengeStatus } from '@/types/points'
import type {
    UpstreamChallengeDetail,
    UpstreamJoinResponse,
    UpstreamStudentChallenge,
} from '@/types/upstream'

export const GET = withAuth<{ params: Promise<{ id: string }> }>(
    async (_request, { token }, { params }) => {
        const { id } = await params
        const authHeaders = getAuthHeader(token)

        const [detailRes, currentRes] = await Promise.all([
            upstream.get<UpstreamChallengeDetail>(`/challenges/${encodeURIComponent(id)}/`, {
                headers: authHeaders,
            }),
            upstream.get<UpstreamStudentChallenge[]>('/student-challenges/', {
                headers: authHeaders,
            }),
        ]).catch((error) => {
            if (isHttpError(error) && error.status === 404) {
                throw new AppError(ErrorCode.CHALLENGE_NOT_FOUND)
            }
            throw error
        })

        const item = detailRes.data
        const progressingIds = new Set(currentRes.data.map((c) => c.challenge))
        const now = new Date()

        let status: ChallengeStatus

        if (item.end_date && now > new Date(item.end_date)) {
            status = 'expired'
        } else if (progressingIds.has(item.id)) {
            status = 'progressing'
        } else if (item.is_active) {
            status = 'active'
        } else {
            status = 'closed'
        }

        return success<ChallengeDetail>({
            id: item.id,
            name: item.name,
            description: item.description,
            is_onetime: item.challenge_type === 'ONETIME',
            points: item.points,
            duration: item.duration_days,
            is_repeatable: item.is_repeatable,
            is_include_weekends: item.include_weekends,
            end_time: item.end_date,
            status,
        })
    }
)

export const POST = withAuth<{ params: Promise<{ id: string }> }>(
    async (_request, { token }, { params }) => {
        const { id } = await params

        await upstream
            .post<UpstreamJoinResponse>(
                `/challenges/${encodeURIComponent(id)}/join/`,
                {},
                {
                    headers: getAuthHeader(token),
                }
            )
            .catch((error) => {
                if (isHttpError(error) && error.status === 400) {
                    const detail = (error.data as { detail?: string } | undefined)?.detail

                    if (detail === '您正在进行此挑战') {
                        throw new AppError(ErrorCode.CHALLENGE_IN_PROGRESS)
                    }

                    if (detail === '挑战已截止') {
                        throw new AppError(ErrorCode.CHALLENGE_EXPIRED)
                    }
                }
                throw error
            })

        return success({ success: true })
    }
)
