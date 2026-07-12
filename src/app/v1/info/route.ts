import type { NextRequest } from 'next/server'
import { fail, internalError, success } from '@/lib/server/api'
import { authenticateRequest } from '@/lib/server/auth'
import { getAuthHeader, isInvalidTokenError, upstream } from '@/lib/server/upstream'
import { isHttpError } from '@/utils/request'

type UpstreamInfoData = {
    student_number: string
    class_name: string
    qq: string
    points: number
}

export async function GET(request: NextRequest) {
    const auth = authenticateRequest(request)
    if (!auth.ok) {
        return auth.response
    }

    try {
        const upstreamResponse = await upstream.get<UpstreamInfoData>(
            `/students/${encodeURIComponent(auth.user.user_id)}/`,
            {
                headers: getAuthHeader(auth.token),
            }
        )

        return success({
            id: auth.user.user_id,
            number: upstreamResponse.data.student_number,
            class: upstreamResponse.data.class_name,
            qq: upstreamResponse.data.qq,
            points: upstreamResponse.data.points,
        })
    } catch (error) {
        if (isInvalidTokenError(error)) {
            return fail(1002, '登录状态无效')
        }

        if (isHttpError(error) && error.status === 404) {
            return fail(2003, '未找到学生信息')
        }

        return internalError()
    }
}
