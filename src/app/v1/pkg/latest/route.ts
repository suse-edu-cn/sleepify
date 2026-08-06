import { readFile } from 'fs/promises'
import { join } from 'path'
import { handleRoute, success } from '@/lib/server/api'
import type { PkgInfo } from '@/types/pkg'

export const GET = handleRoute(async () => {
    const filePath = join(process.cwd(), 'android-pkg.json')
    const raw = await readFile(filePath, 'utf-8')
    const data: PkgInfo = JSON.parse(raw)

    return success<PkgInfo>(data)
})
