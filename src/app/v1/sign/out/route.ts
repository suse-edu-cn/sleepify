import type { NextRequest } from 'next/server'
import { deactivateUserByToken } from '@/lib/db'
import { fail, internalError, success } from '@/lib/server/api'
import { clearAuthCookies, getTokenFromRequest } from '@/lib/server/auth'
import { getAuthHeader, isInvalidTokenError, upstream } from '@/lib/server/upstream'

export async function POST(request: NextRequest) {
    const token = getTokenFromRequest(request)

    if (!token) {
        return clearAuthCookies(fail(1001, '未检测到登录状态'))
    }

    try {
        await upstream.post('/auth/logout/', null, {
            headers: getAuthHeader(token),
        })

        deactivateUserByToken(token)
        return clearAuthCookies(success({}))
    } catch (error) {
        if (isInvalidTokenError(error)) {
            deactivateUserByToken(token)
            return clearAuthCookies(fail(1002, '登录状态无效'))
        }

        return clearAuthCookies(internalError())
    }
}

export function GET() {
    return fail(1000, '请求内容错误')
}
