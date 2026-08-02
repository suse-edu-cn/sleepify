import fs from 'node:fs'
import path from 'node:path'
import {
    createRequestClient,
    isHttpError,
    type RequestClient,
    type RequestConfig,
} from '@/utils/request'

function readEnvFileValue(key: string): string | undefined {
    const envPath = path.join(process.cwd(), '.env')
    if (!fs.existsSync(envPath)) {
        return undefined
    }

    const content = fs.readFileSync(envPath, 'utf-8')
    for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim()
        if (!line || line.startsWith('#')) {
            continue
        }

        const normalized = line.startsWith('export ') ? line.slice(7).trim() : line
        const eqIndex = normalized.indexOf('=')
        if (eqIndex <= 0) {
            continue
        }

        const currentKey = normalized.slice(0, eqIndex).trim()
        if (currentKey !== key) {
            continue
        }

        let value = normalized.slice(eqIndex + 1).trim()
        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1).trim()
        }

        return value || undefined
    }

    return undefined
}

function getUpstreamBaseUrl(): string {
    const baseUrl = process.env.UPSTREAM_API_URL?.trim() || readEnvFileValue('UPSTREAM_API_URL')
    if (!baseUrl) {
        throw new Error(
            '缺少环境变量 UPSTREAM_API_URL，请通过环境变量或 .env 文件配置上游 API 地址'
        )
    }

    return baseUrl
}

let cachedUpstreamClient: RequestClient | null = null

function getUpstreamClient(): RequestClient {
    if (!cachedUpstreamClient) {
        cachedUpstreamClient = createRequestClient({
            baseURL: getUpstreamBaseUrl(),
            timeout: 10000,
        })
    }

    return cachedUpstreamClient
}

export const upstream: RequestClient = {
    request: <T = unknown>(config: RequestConfig) => getUpstreamClient().request<T>(config),
    get: <T = unknown>(url: string, config?: Omit<RequestConfig, 'url' | 'method' | 'data'>) =>
        getUpstreamClient().get<T>(url, config),
    post: <T = unknown>(
        url: string,
        data?: unknown,
        config?: Omit<RequestConfig, 'url' | 'method' | 'data'>
    ) => getUpstreamClient().post<T>(url, data, config),
    put: <T = unknown>(
        url: string,
        data?: unknown,
        config?: Omit<RequestConfig, 'url' | 'method' | 'data'>
    ) => getUpstreamClient().put<T>(url, data, config),
    patch: <T = unknown>(
        url: string,
        data?: unknown,
        config?: Omit<RequestConfig, 'url' | 'method' | 'data'>
    ) => getUpstreamClient().patch<T>(url, data, config),
    delete: <T = unknown>(url: string, config?: Omit<RequestConfig, 'url' | 'method' | 'data'>) =>
        getUpstreamClient().delete<T>(url, config),
}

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
