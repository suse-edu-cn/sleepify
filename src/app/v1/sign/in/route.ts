import { Buffer } from 'node:buffer'
import { getConfig, upsertUser } from '@/lib/db'
import { decrypt } from '@/lib/crypto/ecc'
import { fail, internalError, success } from '@/lib/server/api'
import { upstream } from '@/lib/server/upstream'
import { isHttpError } from '@/utils/request'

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

export async function POST(request: Request) {
    try {
        const rawBody = await request.json().catch(() => null)
        const payloadData = parsePayload(rawBody)

        if (!payloadData) {
            return fail(1000, '请求内容错误')
        }

        const privateKey = getConfig('ecc_private_key')
        if (!privateKey) {
            return fail(5000, '服务器未初始化')
        }

        let decryptedJson: string
        try {
            const decryptedBytes = await decrypt(payloadData.payload, privateKey)
            decryptedJson = new TextDecoder().decode(decryptedBytes)
        } catch (e) {
            console.error('[sign/in] ECC decrypt failed:', e)
            return fail(1000, '请求内容错误')
        }

        const signBody = parseSignBody(JSON.parse(decryptedJson))

        if (!signBody) {
            return fail(1000, '请求内容错误')
        }

        try {
            const upstreamResponse = await upstream.post<{
                token: string
                user: { student_data: { id: string } }
            }>('/auth/login/', {
                username: signBody.username,
                password: Buffer.from(signBody.password, 'base64').toString('utf-8'),
            })

            const token = upstreamResponse.data.token
            const id = upstreamResponse.data.user?.student_data?.id

            if (!token || !id) {
                return internalError()
            }

            upsertUser(id, token)

            const response = success({ token, id })

            response.cookies.set({
                name: 'token',
                value: token,
                httpOnly: false,
                path: '/',
                maxAge: 2592000,
                sameSite: 'lax',
            })

            response.cookies.set({
                name: 'id',
                value: id,
                httpOnly: false,
                path: '/',
                maxAge: 2592000,
                sameSite: 'lax',
            })

            return response
        } catch (error) {
            if (
                isHttpError(error) &&
                error.status === 400 &&
                Array.isArray(
                    (error.data as { non_field_errors?: string[] } | undefined)?.non_field_errors
                )
            ) {
                return fail(2001, '登录失败，用户名或密码错误')
            }

            return internalError()
        }
    } catch {
        return internalError()
    }
}

export function GET() {
    return fail(1000, '请求内容错误')
}

export function DELETE() {
    const response = success({})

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
