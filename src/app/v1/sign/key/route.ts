import { getConfig } from '@/lib/db'
import { ErrorCode } from '@/lib/errors'
import { fail, success } from '@/lib/server/api'

export async function GET() {
    const publicKey = getConfig('ecc_public_key')
    if (!publicKey) {
        return fail(ErrorCode.INTERNAL_ERROR, '服务器未初始化')
    }

    return success({ publicKey })
}
