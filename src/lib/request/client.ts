'use client'

import { snackbar } from 'mdui/functions/snackbar.js'
import type { ApiResponse } from '@/lib/request/types'
import { ApiRequestError } from '@/lib/request/types'
import { createRequestClient, isHttpError, type RequestConfig } from '@/utils/request'

const client = createRequestClient({
    baseURL: '/v1',
    timeout: 10000,
})

const AUTH_ERROR_CODES = new Set([1001, 1002])

export async function requestApi<T extends object = Record<string, unknown>>(
    config: RequestConfig
): Promise<T> {
    let payload: ApiResponse<T>

    try {
        const response = await client.request<ApiResponse<T>>(config)
        payload = response.data
    } catch (error) {
        const data = isHttpError(error)
            ? (error.data as { code?: number; message?: string } | undefined)
            : undefined

        if (data?.code && AUTH_ERROR_CODES.has(data.code)) {
            throw error
        }

        const message = data?.message || '网络请求失败'

        snackbar({
            message,
            closeable: true,
            placement: 'top',
        })

        throw error
    }

    if (payload.code !== 0) {
        if (!AUTH_ERROR_CODES.has(payload.code)) {
            snackbar({
                message: payload.message || '请求失败',
                closeable: true,
                placement: 'top',
            })
        }

        throw new ApiRequestError(payload.code, payload.message || '请求失败')
    }

    return payload.data
}
