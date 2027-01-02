import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import { captureAuthRequests } from '../support/captureAuthRequests'

const base = `${import.meta.env.VITE_BETTER_TOGETHER_API_URI}/api/auth`

describe('useAuthStore requests', () => {
  let capture
  let store

  beforeEach(() => {
    setActivePinia(createPinia())
    capture = captureAuthRequests()
    store = useAuthStore()
  })

  afterEach(() => capture.restore())

  const only = () => {
    expect(capture.requests).toHaveLength(1)
    return capture.requests[0]
  }

  const signUpBody = {
    user: { email: 'a@example.com', password: 'secret-password', person_attributes: { name: 'A', description: 'B' } },
  }

  it.each([
    ['signIn', 'post', 'sign-in', { user: { email: 'a@example.com', password: 'secret-password' } }],
    ['signUp', 'post', 'sign-up', signUpBody],
    ['resetPassword', 'post', 'password', { user: { email: 'a@example.com' } }],
    ['newPassword', 'put', 'password', { user: { reset_password_token: 't', password: 'secret-password' } }],
    ['resendConfirmation', 'post', 'confirmation', { user: { email: 'a@example.com' } }],
  ])('%s sends exactly the params CE reads', async (action, method, path, body) => {
    await store[action](body)
    expect(only()).toMatchObject({ method, url: `${base}/${path}`, body })
    expect(only().body).toStrictEqual(body)
  })

  it('sendConfirmation confirms by token in the query string', async () => {
    await store.sendConfirmation({ confirmation_token: 'abc' })
    expect(only()).toMatchObject({ method: 'get', url: `${base}/confirmation?confirmation_token=abc`, body: undefined })
  })

  it('signOut sends the stored token', async () => {
    store.token = 'Bearer stored-jwt'
    await store.signOut()
    expect(only()).toMatchObject({ method: 'delete', url: `${base}/sign-out`, authorization: 'Bearer stored-jwt' })
    expect(store.token).toBe('')
  })
})
