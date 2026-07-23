import type { NextRequest, NextResponse } from 'next/server'
import { deactivateUserByToken } from '@/lib/db'
import { fail, internalError, success } from '@/lib/server/api'
import { getTokenFromRequest } from '@/lib/server/auth'
import { getAuthHeader, isInvalidTokenError, upstream } from '@/lib/server/upstream'

export async function POST(request: NextRequest) {
    const clearCookies = (response: NextResponse) => {
        response.cookies.set({
            name: 'token',
            value: '',
            httpOnly: false,
            path: '/',
            maxAge: 0,
            sameSite: 'lax',
        })

        response.cookies.set({
            name: 'id',
            value: '',
            httpOnly: false,
            path: '/',
            maxAge: 0,
            sameSite: 'lax',
        })

        return response
    }

    const token = getTokenFromRequest(request)

    if (!token) {
        return clearCookies(fail(1001, '未检测到登录状态'))
    }

    try {
        await upstream.post('/auth/logout/', null, {
            headers: getAuthHeader(token),
        })

        deactivateUserByToken(token)
        return clearCookies(success({}))
    } catch (error) {
        if (isInvalidTokenError(error)) {
            deactivateUserByToken(token)
            return clearCookies(fail(1002, '登录状态无效'))
        }

        return clearCookies(internalError())
    }
}

export function GET() {
    return fail(1000, '请求内容错误')
}
