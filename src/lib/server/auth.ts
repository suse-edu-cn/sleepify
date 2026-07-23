import type { NextRequest, NextResponse } from 'next/server'
import { getActiveUserByToken } from '@/lib/db'
import { fail } from '@/lib/server/api'
import type { UserRecord } from '@/types/user'

export function getTokenFromRequest(request: NextRequest): string | null {
    return request.cookies.get('token')?.value || null
}

type AuthResult =
    | { ok: true; user: UserRecord; token: string }
    | { ok: false; response: ReturnType<typeof fail> }

export function authenticateRequest(request: NextRequest): AuthResult {
    const token = getTokenFromRequest(request)

    if (!token) {
        return { ok: false, response: fail(1001, '未检测到登录状态') }
    }

    const user = getActiveUserByToken(token)

    if (!user) {
        return { ok: false, response: fail(1002, '登录状态无效') }
    }

    return { ok: true, user, token }
}

const AUTH_COOKIE_MAX_AGE = 2592000

const AUTH_COOKIE_BASE_OPTIONS = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    sameSite: 'lax' as const,
}

export function setAuthCookies(response: NextResponse, token: string, id: string): NextResponse {
    response.cookies.set({
        name: 'token',
        value: token,
        ...AUTH_COOKIE_BASE_OPTIONS,
        maxAge: AUTH_COOKIE_MAX_AGE,
    })

    response.cookies.set({
        name: 'id',
        value: id,
        ...AUTH_COOKIE_BASE_OPTIONS,
        maxAge: AUTH_COOKIE_MAX_AGE,
    })

    return response
}

export function clearAuthCookies(response: NextResponse): NextResponse {
    response.cookies.set({
        name: 'token',
        value: '',
        ...AUTH_COOKIE_BASE_OPTIONS,
        maxAge: 0,
    })

    response.cookies.set({
        name: 'id',
        value: '',
        ...AUTH_COOKIE_BASE_OPTIONS,
        maxAge: 0,
    })

    return response
}
