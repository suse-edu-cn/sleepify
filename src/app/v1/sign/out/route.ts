import type { NextRequest } from 'next/server'
import { deactivateUserByToken } from '@/lib/db'
import { ErrorCode } from '@/lib/errors'
import { fail, internalError, success } from '@/lib/server/api'
import { clearAuthCookies, getTokenFromRequest } from '@/lib/server/auth'
import { getAuthHeader, isInvalidTokenError, upstream } from '@/lib/server/upstream'

export async function POST(request: NextRequest) {
    const token = getTokenFromRequest(request)

    if (!token) {
        return clearAuthCookies(fail(ErrorCode.UNAUTHENTICATED))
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
            return clearAuthCookies(fail(ErrorCode.INVALID_TOKEN))
        }

        return clearAuthCookies(internalError())
    }
}

export function GET() {
    return fail(ErrorCode.BAD_REQUEST)
}
