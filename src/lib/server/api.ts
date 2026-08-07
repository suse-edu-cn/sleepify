import { NextResponse } from 'next/server'
import { ERROR_MESSAGES, ErrorCode, isAppError, type ApiErrorCode } from '@/lib/errors'
import { isInvalidTokenError } from '@/lib/server/upstream'
import type { ApiFailure, ApiSuccess } from '@/types/api'

export function success<T extends object>(data: T, status = 200) {
    const payload: ApiSuccess<T> = {
        code: ErrorCode.OK,
        message: '',
        data,
    }

    return NextResponse.json(payload, { status })
}

export function fail(code: ApiErrorCode, message = ERROR_MESSAGES[code], status = 200) {
    const payload: ApiFailure = {
        code,
        message,
        data: {},
    }

    return NextResponse.json(payload, { status })
}

export function internalError(message = ERROR_MESSAGES[ErrorCode.INTERNAL_ERROR]) {
    return fail(ErrorCode.INTERNAL_ERROR, message, 500)
}

export function errorResponse(error: unknown): NextResponse {
    if (isAppError(error)) {
        return fail(error.code, error.message, error.status)
    }

    if (isInvalidTokenError(error)) {
        return fail(ErrorCode.INVALID_TOKEN)
    }

    return internalError()
}

export function handleRoute<TArgs extends unknown[]>(
    handler: (...args: TArgs) => Promise<NextResponse> | NextResponse
) {
    return async (...args: TArgs): Promise<NextResponse> => {
        try {
            return await handler(...args)
        } catch (error) {
            return errorResponse(error)
        }
    }
}
