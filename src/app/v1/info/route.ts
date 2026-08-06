import { AppError, ErrorCode } from '@/lib/errors'
import { success } from '@/lib/server/api'
import { withAuth } from '@/lib/server/auth'
import { getAuthHeader, upstream } from '@/lib/server/upstream'
import { isHttpError } from '@/utils/request'
import type { UpstreamInfoData } from '@/types/upstream'
import type { UserInfo } from '@/types/user'

export const GET = withAuth(async (_request, { user, token }) => {
    const upstreamResponse = await upstream
        .get<UpstreamInfoData>(`/students/${encodeURIComponent(user.user_id)}/`, {
            headers: getAuthHeader(token),
        })
        .catch((error) => {
            if (isHttpError(error) && error.status === 404) {
                throw new AppError(ErrorCode.STUDENT_NOT_FOUND)
            }
            throw error
        })

    return success<UserInfo>({
        id: user.user_id,
        number: upstreamResponse.data.student_number,
        class: upstreamResponse.data.class_name,
        qq: upstreamResponse.data.qq,
        points: upstreamResponse.data.points,
    })
})
