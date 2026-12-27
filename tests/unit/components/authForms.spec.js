import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, enableAutoUnmount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createBootstrap, BOrchestrator } from 'bootstrap-vue-next'
import BtUserSignInForm from '@/components/BtUserSignInForm.vue'
import BtUserSignUpForm from '@/components/BtUserSignUpForm.vue'
import BtUserResetPasswordForm from '@/components/BtUserResetPasswordForm.vue'
import BtUserNewPasswordForm from '@/components/BtUserNewPasswordForm.vue'
import BtUserResendConfirmationForm from '@/components/BtUserResendConfirmationForm.vue'
import UserResendConfirmation from '@/pages/UserResendConfirmation.vue'
import { captureAuthRequests } from '../support/captureAuthRequests'
import BtApiAuth from '@/endpoints/BtApiAuth'

const base = `${import.meta.env.VITE_BETTER_TOGETHER_API_URI}/api/auth`

enableAutoUnmount(afterEach)

describe('auth forms', () => {
  let capture
  let pinia
  let router
  let plugins

  beforeEach(async () => {
    pinia = createPinia()
    setActivePinia(pinia)
    const page = { template: '<div />' }
    router = createRouter({
      history: createMemoryHistory(),
      routes: ['/', '/me', '/users/sign-in', '/users/sign-up'].map((path) => ({ path, component: page })),
    })
    await router.push('/')
    plugins = [pinia, router, createBootstrap()]
    capture = captureAuthRequests()
  })

  afterEach(() => {
    capture.restore()
    vi.unstubAllEnvs()
    document.body.innerHTML = ''
  })

  // Toasts need an orchestrator mounted in the same app, as BtApp provides.
  function mountInApp(component, props = {}, stubs = {}) {
    const Host = defineComponent({ render: () => h('div', [h(BOrchestrator), h(component, props)]) })
    return mount(Host, { attachTo: document.body, global: { plugins, stubs } })
  }

  async function submit(component, fields, props = {}) {
    const wrapper = mountInApp(component, props)
    for (const [id, value] of Object.entries(fields)) await wrapper.find(`#${id}`).setValue(value)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(capture.requests).toHaveLength(1)
    return capture.requests[0]
  }

  it('sign-in', async () => {
    const request = await submit(BtUserSignInForm, {
      'sign-in-email': 'a@example.com',
      'sign-in-password': 'secret-password',
    })
    expect(request).toMatchObject({ method: 'post', url: `${base}/sign-in` })
    expect(request.body).toStrictEqual({ user: { email: 'a@example.com', password: 'secret-password' } })
    expect(router.currentRoute.value.path).toBe('/me')
  })

  const signUpFields = {
    'sign-up-email': 'a@example.com',
    'sign-up-password': 'secret-password',
    'sign-up-name': 'A',
    'sign-up-description': 'B',
  }
  const signUpUser = {
    email: 'a@example.com', password: 'secret-password', person_attributes: { name: 'A', description: 'B' },
  }
  const agreementIds = ['sign-up-privacy-policy', 'sign-up-terms-of-service', 'sign-up-code-of-conduct']

  it('sign-up sends each ticked agreement beside user', async () => {
    const ticked = Object.fromEntries(agreementIds.map((id) => [id, true]))
    const request = await submit(BtUserSignUpForm, { ...signUpFields, ...ticked })
    expect(request).toMatchObject({ method: 'post', url: `${base}/sign-up` })
    expect(request.body).toStrictEqual({
      user: signUpUser,
      privacy_policy_agreement: '1',
      terms_of_service_agreement: '1',
      code_of_conduct_agreement: '1',
    })
  })

  it('sign-up sends no acceptance for unticked agreements', async () => {
    const request = await submit(BtUserSignUpForm, { ...signUpFields, 'sign-up-privacy-policy': true })
    expect(request.body).toStrictEqual({ user: signUpUser, privacy_policy_agreement: '1' })
  })

  it('sign-up agreements start unticked, required, labelled and linked', () => {
    vi.stubEnv('VITE_BETTER_TOGETHER_API_URI', 'https://ce.example.test/bt')
    const wrapper = mountInApp(BtUserSignUpForm)
    for (const id of agreementIds) {
      const box = wrapper.find(`#${id}`)
      expect(box.element.checked).toBe(false)
      expect(box.element.required).toBe(true)
      expect(wrapper.find(`label[for="${id}"]`).text()).toContain('I accept the')
    }
    expect(wrapper.findAll('a').map((a) => a.attributes('href'))).toEqual(
      ['privacy-policy', 'terms-of-service', 'code-of-conduct'].map((slug) => `https://ce.example.test/en/bt/agreements/${slug}`),
    )
  })

  it('sign-up shows every error CE returns', async () => {
    const restore = BtApiAuth.defaults.adapter
    BtApiAuth.defaults.adapter = async (config) => {
      throw Object.assign(new Error('422'), { config, response: { data: { errors: ['Email is taken', 'Name is blank'] } } })
    }
    const wrapper = mountInApp(BtUserSignUpForm)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(document.body.textContent).toContain('Email is taken Name is blank')
    BtApiAuth.defaults.adapter = restore
  })

  it('password reset request', async () => {
    const request = await submit(BtUserResetPasswordForm, { 'reset-email': 'a@example.com' })
    expect(request).toMatchObject({ method: 'post', url: `${base}/password` })
    expect(request.body).toStrictEqual({ user: { email: 'a@example.com' } })
  })

  it('new password', async () => {
    const request = await submit(
      BtUserNewPasswordForm,
      { 'new-password': 'secret-password' },
      { resetPasswordToken: 'reset-token' },
    )
    expect(request).toMatchObject({ method: 'put', url: `${base}/password` })
    expect(request.body).toStrictEqual({ user: { reset_password_token: 'reset-token', password: 'secret-password' } })
  })

  it('resend confirmation', async () => {
    const request = await submit(BtUserResendConfirmationForm, { 'resend-email': 'a@example.com' })
    expect(request).toMatchObject({ method: 'post', url: `${base}/confirmation` })
    expect(request.body).toStrictEqual({ user: { email: 'a@example.com' } })
    // The real toast composable and orchestrator, so a renamed library export fails here.
    expect(document.body.textContent).toContain('Confirmation email sent')
  })

  it('confirm by token', async () => {
    mountInApp(UserResendConfirmation, { confirmationToken: 'abc' }, { BtUserResendConfirmationForm: true })
    await flushPromises()
    expect(capture.requests).toHaveLength(1)
    expect(capture.requests[0]).toMatchObject({ method: 'get', url: `${base}/confirmation?confirmation_token=abc` })
  })
})
