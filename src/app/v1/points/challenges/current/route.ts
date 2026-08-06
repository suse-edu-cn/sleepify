import { success } from '@/lib/server/api'
import { withAuth } from '@/lib/server/auth'
import { getAuthHeader, upstream } from '@/lib/server/upstream'
import type { CurrentChallenge } from '@/types/points'
import type { UpstreamStudentChallenge } from '@/types/upstream'

export const GET = withAuth(async (_request, { token }) => {
    const upstreamResponse = await upstream.get<UpstreamStudentChallenge[]>(
        '/student-challenges/',
        {
            headers: getAuthHeader(token),
        }
    )

    return success<CurrentChallenge[]>(
        upstreamResponse.data.map((item) => ({
            id: item.challenge,
            name: item.challenge_name,
            is_onetime: item.challenge_type === 'ONETIME',
            points: item.challenge_points,
            duration: item.challenge_duration,
            start_date: item.start_date,
            end_date: item.challenge_end_date,
            completed_date: item.completed_at,
            status: item.status,
        }))
    )
})
