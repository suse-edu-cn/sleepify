export type RequestMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export type RequestParams = Record<string, string | number | boolean | null | undefined>

export type RequestConfig = {
    url: string
    method?: RequestMethod
    data?: unknown
    params?: RequestParams
    headers?: HeadersInit
    timeout?: number
    signal?: AbortSignal
}

export type RequestClientOptions = {
    baseURL?: string
    timeout?: number
    headers?: HeadersInit
}

export type HttpResponse<T = unknown> = {
    data: T
    status: number
    headers: Headers
}

export type RequestClient = {
    request: <T = unknown>(config: RequestConfig) => Promise<HttpResponse<T>>
    get: <T = unknown>(
        url: string,
        config?: Omit<RequestConfig, 'url' | 'method' | 'data'>
    ) => Promise<HttpResponse<T>>
    post: <T = unknown>(
        url: string,
        data?: unknown,
        config?: Omit<RequestConfig, 'url' | 'method' | 'data'>
    ) => Promise<HttpResponse<T>>
    put: <T = unknown>(
        url: string,
        data?: unknown,
        config?: Omit<RequestConfig, 'url' | 'method' | 'data'>
    ) => Promise<HttpResponse<T>>
    patch: <T = unknown>(
        url: string,
        data?: unknown,
        config?: Omit<RequestConfig, 'url' | 'method' | 'data'>
    ) => Promise<HttpResponse<T>>
    delete: <T = unknown>(
        url: string,
        config?: Omit<RequestConfig, 'url' | 'method' | 'data'>
    ) => Promise<HttpResponse<T>>
}

/**
 * 非 HTTP 2xx 报错
 */
export class HttpError<T = unknown> extends Error {
    readonly status: number
    readonly data: T
    readonly headers: Headers

    constructor(status: number, data: T, headers: Headers, message?: string) {
        super(message ?? `Request failed with status ${status}`)
        this.name = 'HttpError'
        this.status = status
        this.data = data
        this.headers = headers
    }
}

export function isHttpError(error: unknown): error is HttpError {
    return error instanceof HttpError
}

function resolveUrl(baseURL: string | undefined, url: string, params?: RequestParams): string {
    const isAbsolute = /^https?:\/\//i.test(url)
    let resolved: string

    if (isAbsolute || !baseURL) {
        resolved = url
    } else if (!url) {
        resolved = baseURL
    } else {
        resolved = `${baseURL.replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`
    }

    if (!params) {
        return resolved
    }

    const searchParams = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null) {
            searchParams.append(key, String(value))
        }
    }

    const query = searchParams.toString()
    if (!query) {
        return resolved
    }

    return `${resolved}${resolved.includes('?') ? '&' : '?'}${query}`
}

function mergeHeaders(defaultHeaders?: HeadersInit, requestHeaders?: HeadersInit): Headers {
    const headers = new Headers(defaultHeaders)
    if (requestHeaders) {
        new Headers(requestHeaders).forEach((value, key) => {
            headers.set(key, value)
        })
    }
    return headers
}

function createTimeoutSignal(
    timeout?: number,
    externalSignal?: AbortSignal
): AbortSignal | undefined {
    const timeoutSignal =
        timeout !== undefined && timeout > 0 ? AbortSignal.timeout(timeout) : undefined

    if (externalSignal && timeoutSignal) {
        return AbortSignal.any([externalSignal, timeoutSignal])
    }

    return externalSignal ?? timeoutSignal
}

function isNativeBody(data: unknown): data is BodyInit {
    return (
        typeof data === 'string' ||
        data instanceof FormData ||
        data instanceof URLSearchParams ||
        data instanceof Blob ||
        data instanceof ArrayBuffer ||
        ArrayBuffer.isView(data)
    )
}

async function parseResponseBody(response: Response): Promise<unknown> {
    if (response.status === 204 || response.status === 205) {
        return undefined
    }

    const text = await response.text()
    if (!text) {
        return undefined
    }

    try {
        return JSON.parse(text)
    } catch {
        return text
    }
}

/**
 * 创建一个轻量统一配置的 HTTP client
 */
export function createRequestClient(defaults: RequestClientOptions = {}): RequestClient {
    const request = async <T = unknown>(config: RequestConfig): Promise<HttpResponse<T>> => {
        const method = config.method ?? 'GET'
        const targetUrl = resolveUrl(defaults.baseURL, config.url, config.params)
        const headers = mergeHeaders(defaults.headers, config.headers)
        const signal = createTimeoutSignal(config.timeout ?? defaults.timeout, config.signal)

        let body: BodyInit | undefined
        if (config.data !== undefined && config.data !== null) {
            if (isNativeBody(config.data)) {
                body = config.data
            } else {
                body = JSON.stringify(config.data)
                if (!headers.has('Content-Type')) {
                    headers.set('Content-Type', 'application/json')
                }
            }
        }

        const response = await fetch(targetUrl, {
            method,
            headers,
            body,
            signal,
        })

        const data = await parseResponseBody(response)

        if (!response.ok) {
            throw new HttpError(response.status, data, response.headers)
        }

        return {
            data: data as T,
            status: response.status,
            headers: response.headers,
        }
    }

    return {
        request,
        get: (url, config) => request({ ...config, url, method: 'GET' }),
        post: (url, data, config) => request({ ...config, url, method: 'POST', data }),
        put: (url, data, config) => request({ ...config, url, method: 'PUT', data }),
        patch: (url, data, config) => request({ ...config, url, method: 'PATCH', data }),
        delete: (url, config) => request({ ...config, url, method: 'DELETE' }),
    }
}

export const request = createRequestClient()
