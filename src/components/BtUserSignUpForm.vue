<template>
  <BForm @submit.prevent="handleSubmit">
    <fieldset>
      <legend>{{ t('bt.auth.login_info') }}</legend>
      <BFormGroup
        :label="t('bt.auth.email')"
        label-for="sign-up-email"
      >
        <BFormInput
          id="sign-up-email"
          v-model="form.user.email"
          type="email"
          required
          :placeholder="t('bt.auth.email')"
        />
      </BFormGroup>
      <BFormGroup
        :label="t('bt.auth.password')"
        label-for="sign-up-password"
      >
        <BFormInput
          id="sign-up-password"
          v-model="form.user.password"
          type="password"
          required
          minlength="12"
          :placeholder="t('bt.auth.password')"
        />
        <BFormText>{{ t('bt.auth.password_hint') }}</BFormText>
      </BFormGroup>
    </fieldset>
    <fieldset>
      <legend>{{ t('bt.auth.personal_info') }}</legend>
      <BFormGroup
        :label="t('bt.person.name_label')"
        label-for="sign-up-name"
      >
        <BFormInput
          id="sign-up-name"
          v-model="form.user.person_attributes.name"
          type="text"
          required
          :placeholder="t('bt.person.name_label')"
        />
      </BFormGroup>
      <BFormGroup
        :label="t('bt.person.description_label')"
        label-for="sign-up-description"
      >
        <BFormTextarea
          id="sign-up-description"
          v-model="form.user.person_attributes.description"
          required
          :placeholder="t('bt.person.description_label')"
          rows="3"
        />
      </BFormGroup>
    </fieldset>
    <fieldset>
      <legend>{{ t('bt.auth.agreements.heading') }}</legend>
      <div
        v-for="agreement in agreements"
        :key="agreement.key"
        class="mb-3"
      >
        <BFormCheckbox
          :id="`sign-up-${agreement.slug}`"
          v-model="accepted[agreement.key]"
          :name="`${agreement.key}_agreement`"
          required
        >
          {{ t('bt.auth.agreements.accept', { name: t(`bt.auth.agreements.names.${agreement.key}`) }) }}
        </BFormCheckbox>
        <a
          :href="agreementUrl(agreement.slug)"
          target="_blank"
          rel="noopener"
        >
          {{ t('bt.auth.agreements.read', { name: t(`bt.auth.agreements.names.${agreement.key}`) }) }}
        </a>
      </div>
    </fieldset>
    <BButton
      type="submit"
      variant="primary"
      class="w-100"
      :disabled="loading"
    >
      {{ t('bt.auth.sign_up') }}
    </BButton>
  </BForm>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { BForm, BFormGroup, BFormInput, BFormTextarea, BFormText, BFormCheckbox, BButton } from 'bootstrap-vue-next'
import { useAuthStore } from '../stores/auth'
import { useToaster } from '../composables/useToaster'

const { t, locale } = useI18n()

const authStore = useAuthStore()
const router = useRouter()
const { toast } = useToaster()
const loading = ref(false)

const form = reactive({ user: { email: '', password: '', person_attributes: { name: '', description: '' } } })

// CE has no API listing a platform's required agreements, so these are its three registration defaults.
const agreements = [
  { key: 'privacy_policy', slug: 'privacy-policy' },
  { key: 'terms_of_service', slug: 'terms-of-service' },
  { key: 'code_of_conduct', slug: 'code-of-conduct' },
]
const accepted = reactive(Object.fromEntries(agreements.map(({ key }) => [key, false])))

// CE routes accept its own locales only, so fr-CA becomes fr and anything else en.
function ceLocale() {
  const language = locale.value.split('-')[0]
  return ['en', 'es', 'fr', 'uk'].includes(language) ? language : 'en'
}

// CE's public agreement pages put the locale ahead of any route scope (such as /bt) in the API URI.
function agreementUrl(slug) {
  const api = new URL(import.meta.env.VITE_BETTER_TOGETHER_API_URI || '/', window.location.origin)
  return `${api.origin}/${ceLocale()}${api.pathname.replace(/\/$/, '')}/agreements/${slug}`
}

// CE wants each acceptance beside `user`, and only for boxes the person ticked.
function acceptances() {
  return Object.fromEntries(
    agreements.filter(({ key }) => accepted[key]).map(({ key }) => [`${key}_agreement`, '1']),
  )
}

async function handleSubmit() {
  loading.value = true
  try {
    await authStore.signUp({ ...form, ...acceptances() })
    await router.push('/users/sign-in')
    toast('Please check your email to confirm your account.', 'success')
  } catch (err) {
    const data = err?.response?.data
    const msg = data?.errors?.join(' ') || data?.error || 'Sign up failed. Please try again.'
    toast(msg, 'danger')
  } finally {
    loading.value = false
  }
}
</script>
