export type EmptyData = Record<string, never>

export type ApiSuccess<T extends object> = {
    code: 0
    message: ''
    data: T
}

export type ApiFailure = {
    code: number
    message: string
    data: EmptyData
}

export type ApiResponse<T extends object> = {
    code: number
    message: string
    data: T
}
