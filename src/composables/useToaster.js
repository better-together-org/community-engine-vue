import { useToast } from 'bootstrap-vue-next'

export function useToaster() {
  const { create } = useToast()

  function toast(msg, type = null, opts = {}) {
    create({
      body: msg,
      variant: type,
      solid: true,
      modelValue: opts.autoHideDelay || 2000,
      title: opts.title,
      position: 'top-end',
    })
  }

  return { toast }
}
