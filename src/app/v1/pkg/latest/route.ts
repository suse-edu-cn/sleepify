import { readFile } from 'fs/promises'
import { join } from 'path'
import { internalError, success } from '@/lib/server/api'
import type { PkgInfo } from '@/types/pkg'

export async function GET() {
    try {
        const filePath = join(process.cwd(), 'android-pkg.json')
        const raw = await readFile(filePath, 'utf-8')
        const data: PkgInfo = JSON.parse(raw)

        return success<PkgInfo>(data)
    } catch {
        return internalError()
    }
}
