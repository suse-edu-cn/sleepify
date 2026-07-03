'use client'

import { useRef, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { snackbar } from 'mdui/functions/snackbar.js'
import { requestApi } from '@/lib/request/client'
import { encrypt } from '@/lib/crypto/ecc'
import '../styles/sign.css'

function validateSignInput(username: string, password: string): string | null {
    if (username.length < 9) {
        return '用户名长度必须大于 8'
    }
    if (!/^\d+$/.test(username)) {
        return '用户名必须为纯数字'
    }
    if (password.length < 9) {
        return '密码长度必须大于 8'
    }
    return null
}

function encodeBase64(value: string) {
    const bytes = new TextEncoder().encode(value)
    let binary = ''

    bytes.forEach((byte) => {
        binary += String.fromCharCode(byte)
    })

    return btoa(binary)
}

const emptySubscribe = () => () => {}

export default function SignPage() {
    const router = useRouter()
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const isAndroid = useSyncExternalStore(
        emptySubscribe,
        () => /android/i.test(navigator.userAgent),
        () => false
    )
    const lastSubmitAtRef = useRef(0)

    const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault()

        const now = Date.now()

        if (now - lastSubmitAtRef.current < 1000) {
            snackbar({
                message: '操作过于频繁，稍后再试',
                closeable: true,
                placement: 'top',
            })
            return
        }

        lastSubmitAtRef.current = now

        const validationError = validateSignInput(username, password)

        if (validationError) {
            snackbar({
                message: validationError,
                closeable: true,
                placement: 'top',
            })
            return
        }

        setSubmitting(true)

        try {
            const { publicKey } = await requestApi<{ publicKey: string }>({
                url: '/sign/key',
                method: 'GET',
            })

            const plaintext = JSON.stringify({
                username,
                password: encodeBase64(password),
            })

            let payload: string
            try {
                payload = await encrypt(new TextEncoder().encode(plaintext), publicKey)
            } catch (e) {
                console.error('[sign] encrypt failed:', e)
                snackbar({ message: '加密失败', closeable: true, placement: 'top' })
                return
            }

            await requestApi<{ token: string; id: string }>({
                url: '/sign/in',
                method: 'POST',
                data: { payload },
            })

            router.replace('/')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <section className="sleepify-sign-wrap">
            <mdui-card className="sleepify-sign-card">
                <h1 className="sleepify-sign-title">登录睡了么</h1>
                <p className="sleepify-sign-subtitle">输入学号密码后继续</p>

                <form className="sleepify-form" onSubmit={onSubmit}>
                    <mdui-text-field
                        required
                        label="用户名"
                        value={username}
                        inputmode="numeric"
                        variant="outlined"
                        onInput={(event) => {
                            setUsername((event.target as HTMLInputElement).value)
                        }}
                    />

                    <mdui-text-field
                        required
                        type="password"
                        label="密码"
                        value={password}
                        variant="outlined"
                        onInput={(event) => {
                            setPassword((event.target as HTMLInputElement).value)
                        }}
                    />

                    <mdui-button
                        type="submit"
                        variant="filled"
                        full-width
                        loading={submitting}
                        disabled={submitting}
                    >
                        登录
                    </mdui-button>
                </form>
            </mdui-card>

            {isAndroid && (
                <mdui-button
                    variant="text"
                    icon="android"
                    onClick={() => {
                        window.location.href = '/v1/pkg/url'
                    }}
                >
                    获取 App
                </mdui-button>
            )}
        </section>
    )
}
