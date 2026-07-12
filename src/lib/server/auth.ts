import type { NextRequest } from 'next/server'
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
