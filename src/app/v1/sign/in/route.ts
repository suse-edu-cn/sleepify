import { Buffer } from 'node:buffer'
import { getConfig, upsertUser } from '@/lib/db'
import { decrypt } from '@/lib/crypto/ecc'
import { AppError, ErrorCode } from '@/lib/errors'
import { fail, handleRoute, internalError, success } from '@/lib/server/api'
import { clearAuthCookies, setAuthCookies } from '@/lib/server/auth'
import { upstream } from '@/lib/server/upstream'
import { isHttpError } from '@/utils/request'
import type { UpstreamLoginResponse } from '@/types/upstream'

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parsePayload(value: unknown): { payload: string } | null {
    if (!isRecord(value) || typeof value.payload !== 'string') {
        return null
    }
    return { payload: value.payload }
}

function parseSignBody(value: unknown): { username: string; password: string } | null {
    if (
        !isRecord(value) ||
        typeof value.username !== 'string' ||
        typeof value.password !== 'string'
    ) {
        return null
    }
    return {
        username: value.username,
        password: value.password,
    }
}

export const POST = handleRoute(async (request: Request) => {
    const rawBody = await request.json().catch(() => null)
    const payloadData = parsePayload(rawBody)

    if (!payloadData) {
        throw new AppError(ErrorCode.BAD_REQUEST)
    }

    const privateKey = getConfig('ecc_private_key')
    if (!privateKey) {
        throw new AppError(ErrorCode.INTERNAL_ERROR, '服务器未初始化')
    }

    let decryptedJson: string
    try {
        const decryptedBytes = await decrypt(payloadData.payload, privateKey)
        decryptedJson = new TextDecoder().decode(decryptedBytes)
    } catch (e) {
        console.error('[sign/in] ECC decrypt failed:', e)
        throw new AppError(ErrorCode.BAD_REQUEST)
    }

    const signBody = parseSignBody(JSON.parse(decryptedJson))

    if (!signBody) {
        throw new AppError(ErrorCode.BAD_REQUEST)
    }

    const upstreamResponse = await upstream
        .post<UpstreamLoginResponse>('/auth/login/', {
            username: signBody.username,
            password: Buffer.from(signBody.password, 'base64').toString('utf-8'),
        })
        .catch((error) => {
            if (
                isHttpError(error) &&
                error.status === 400 &&
                Array.isArray(
                    (error.data as { non_field_errors?: string[] } | undefined)?.non_field_errors
                )
            ) {
                throw new AppError(ErrorCode.LOGIN_FAILED)
            }
            throw error
        })

    const token = upstreamResponse.data.token
    const id = upstreamResponse.data.user?.student_data?.id

    if (!token || !id) {
        return internalError()
    }

    upsertUser(id, token)

    return setAuthCookies(success({ token, id }), token, id)
})

export function GET() {
    return fail(ErrorCode.BAD_REQUEST)
}

export function DELETE() {
    return clearAuthCookies(success({}))
}
