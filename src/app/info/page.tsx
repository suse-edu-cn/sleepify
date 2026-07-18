'use client'

import { useState, useSyncExternalStore } from 'react'
import '../styles/info.css'
import { useRouter } from 'next/navigation'
import { dialog } from 'mdui/functions/dialog.js'
import { snackbar } from 'mdui/functions/snackbar.js'
import { useUserState } from '@/components/UserStateProvider'
import { requestApi } from '@/lib/request/client'
import { version } from '@/../package.json'

async function copyText(text: string) {
    if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
        return
    }

    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()

    const copied = document.execCommand('copy')
    document.body.removeChild(textarea)

    if (!copied) {
        throw new Error('copy failed')
    }
}

const emptySubscribe = () => () => {}

export default function InfoPage() {
    const router = useRouter()
    const { user, userLoading, clearUser } = useUserState()
    const [signingOut, setSigningOut] = useState(false)
    const isAndroid = useSyncExternalStore(
        emptySubscribe,
        () => /android/i.test(navigator.userAgent),
        () => false
    )

    const clearLocalCookies = async () => {
        await fetch('/v1/sign/in', { method: 'DELETE' }).catch(() => {})
        document.cookie = 'token=; path=/; max-age=0'
        document.cookie = 'id=; path=/; max-age=0'
    }

    const onSignOut = async () => {
        if (signingOut) {
            return
        }

        setSigningOut(true)

        try {
            await requestApi<Record<string, never>>({
                url: '/sign/out',
                method: 'POST',
            })
        } catch {
            await clearLocalCookies()
        } finally {
            clearUser()
            setSigningOut(false)
            router.replace('/sign')
        }
    }

    const onLocalSignOut = async () => {
        if (signingOut) {
            return
        }

        setSigningOut(true)

        try {
            await clearLocalCookies()
        } finally {
            clearUser()
            setSigningOut(false)
            router.replace('/sign')
        }
    }

    const onShare = async () => {
        const shareText = window.location.origin

        await copyText(shareText)
        snackbar({
            message: '已复制链接，分享给别人吧！',
            closeable: true,
            placement: 'top',
        })
    }

    return (
        <section className="sleepify-page">
            <mdui-card className="sleepify-avatar-area">
                <mdui-avatar
                    src={
                        user?.qq
                            ? `https://q.qlogo.cn/g?b=qq&nk=${user.qq}&s=0`
                            : 'https://obj.crrashh.com/crr-builds-fe/icons/sleepify-next.jpg'
                    }
                    className="sleepify-avatar"
                />
                <div className="sleepify-info-title">睡了么</div>
            </mdui-card>

            <div className="sleepify-info-area">
                <div className="sleepify-catalog">个人信息</div>
                <mdui-card>
                    {userLoading ? (
                        <mdui-circular-progress></mdui-circular-progress>
                    ) : (
                        <mdui-list className="sleepify-info-list">
                            <mdui-list-item className="sleepify-info-item" icon="class">
                                <div className="sleepify-info-row">
                                    <span>学号</span>
                                    <span className="sleepify-info-value">
                                        {user?.number ?? '-'}
                                    </span>
                                </div>
                            </mdui-list-item>
                            <mdui-list-item className="sleepify-info-item" icon="school">
                                <div className="sleepify-info-row">
                                    <span>班级</span>
                                    <span className="sleepify-info-value">
                                        {user?.class ?? '-'}
                                    </span>
                                </div>
                            </mdui-list-item>
                            <mdui-list-item className="sleepify-info-item" icon="star">
                                <div className="sleepify-info-row">
                                    <span>积分</span>
                                    <span className="sleepify-info-value">
                                        {typeof user?.points === 'number' ? user.points : '-'}
                                    </span>
                                </div>
                            </mdui-list-item>
                        </mdui-list>
                    )}
                </mdui-card>
            </div>

            <div className="sleepify-info-area">
                <div className="sleepify-catalog">关于应用</div>
                <mdui-card>
                    <mdui-list className="sleepify-info-list">
                        <mdui-list-item
                            className="sleepify-info-item"
                            icon="share"
                            end-icon="arrow_right"
                            onClick={() => {
                                void onShare()
                            }}
                        >
                            <div className="sleepify-info-row">
                                <span>分享</span>
                            </div>
                        </mdui-list-item>
                        {isAndroid && (
                            <mdui-list-item
                                className="sleepify-info-item"
                                icon="android"
                                end-icon="arrow_right"
                                onClick={() => {
                                    window.location.href = '/v1/pkg/url'
                                }}
                            >
                                <div className="sleepify-info-row">
                                    <span>获取 App</span>
                                </div>
                            </mdui-list-item>
                        )}
                        <mdui-list-item className="sleepify-info-item" icon="info">
                            <div className="sleepify-info-row">
                                <span>版本</span>
                                <span className="sleepify-info-value">{'v' + version}</span>
                            </div>
                        </mdui-list-item>
                    </mdui-list>
                </mdui-card>
            </div>

            <mdui-button
                variant="filled"
                full-width
                loading={signingOut}
                disabled={signingOut}
                onClick={() => {
                    dialog({
                        headline: '退出登录',
                        description:
                            '若仅退出当前设备将保留自动打卡配置，若下线全部设备会停止自动打卡。',
                        closeOnEsc: true,
                        closeOnOverlayClick: true,
                        stackedActions: true,
                        actions: [
                            {
                                text: '仅退出当前设备',
                                onClick: () => {
                                    void onLocalSignOut()
                                },
                            },
                            {
                                text: '下线全部设备',
                                onClick: () => {
                                    void onSignOut()
                                },
                            },
                            {
                                text: '取消',
                            },
                        ],
                    })
                }}
                suppressHydrationWarning
            >
                退出登录
            </mdui-button>

            <p className="sleepify-info-copyright">&copy; 2026 crrashh1542.</p>
        </section>
    )
}
