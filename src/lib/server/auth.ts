import type { NextRequest, NextResponse } from 'next/server'
import { getActiveUserByToken } from '@/lib/db'
import { ErrorCode } from '@/lib/errors'
import { fail, handleRoute } from '@/lib/server/api'
import type { UserRecord } from '@/types/user'

export function getTokenFromRequest(request: NextRequest): string | null {
    return request.cookies.get('token')?.value || null
}

export type AuthContext = {
    user: UserRecord
    token: string
}

type AuthResult = ({ ok: true } & AuthContext) | { ok: false; response: ReturnType<typeof fail> }

export function authenticateRequest(request: NextRequest): AuthResult {
    const token = getTokenFromRequest(request)

    if (!token) {
        return { ok: false, response: fail(ErrorCode.UNAUTHENTICATED) }
    }

    const user = getActiveUserByToken(token)

    if (!user) {
        return { ok: false, response: fail(ErrorCode.INVALID_TOKEN) }
    }

    return { ok: true, user, token }
}

export function withAuth<TContext = unknown>(
    handler: (
        request: NextRequest,
        auth: AuthContext,
        context: TContext
    ) => Promise<NextResponse> | NextResponse
) {
    return handleRoute(async (request: NextRequest, context: TContext) => {
        const auth = authenticateRequest(request)
        if (!auth.ok) {
            return auth.response
        }

        return await handler(request, { user: auth.user, token: auth.token }, context)
    })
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
