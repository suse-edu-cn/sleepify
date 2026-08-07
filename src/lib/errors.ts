export const ErrorCode = {
    OK: 0,
    BAD_REQUEST: 1000,
    UNAUTHENTICATED: 1001,
    INVALID_TOKEN: 1002,
    INVALID_PAYLOAD: 1005,
    CHALLENGE_IN_PROGRESS: 1011,
    CHALLENGE_EXPIRED: 1012,
    LOGIN_FAILED: 2001,
    SLEEP_IN_PROGRESS: 2002,
    STUDENT_NOT_FOUND: 2003,
    CHALLENGE_NOT_FOUND: 2004,
    INTERNAL_ERROR: 5000,
} as const

export type ApiErrorCode = Exclude<(typeof ErrorCode)[keyof typeof ErrorCode], typeof ErrorCode.OK>

export const ERROR_MESSAGES: Record<ApiErrorCode, string> = {
    [ErrorCode.BAD_REQUEST]: '请求内容错误',
    [ErrorCode.UNAUTHENTICATED]: '未检测到登录状态',
    [ErrorCode.INVALID_TOKEN]: '登录状态无效',
    [ErrorCode.INVALID_PAYLOAD]: '请求的内容不符合要求',
    [ErrorCode.CHALLENGE_IN_PROGRESS]: '挑战正在进行中',
    [ErrorCode.CHALLENGE_EXPIRED]: '挑战已截止',
    [ErrorCode.LOGIN_FAILED]: '登录失败，用户名或密码错误',
    [ErrorCode.SLEEP_IN_PROGRESS]: '已有进行中的睡眠记录',
    [ErrorCode.STUDENT_NOT_FOUND]: '未找到学生信息',
    [ErrorCode.CHALLENGE_NOT_FOUND]: '未找到挑战信息',
    [ErrorCode.INTERNAL_ERROR]: '服务器内部错误',
}

/**
 * 业务层统一异常，由路由包装器映射为标准 API 响应
 */
export class AppError extends Error {
    readonly code: ApiErrorCode
    readonly status: number

    constructor(code: ApiErrorCode, message = ERROR_MESSAGES[code], status = 200) {
        super(message)
        this.name = 'AppError'
        this.code = code
        this.status = status
    }
}

export function isAppError(error: unknown): error is AppError {
    return error instanceof AppError
}
