import { createRequestClient, isHttpError } from '@/utils/request'

export const upstream = createRequestClient({
    baseURL: 'http://43.136.175.216:8000/api',
    timeout: 10000,
})

export function getAuthHeader(token: string) {
    return {
        Authorization: `Token ${token}`,
    }
}

export function isInvalidTokenError(error: unknown) {
    if (!isHttpError(error)) {
        return false
    }

    return (
        error.status === 401 &&
        (error.data as { detail?: string } | undefined)?.detail === '认证令牌无效。'
    )
}
