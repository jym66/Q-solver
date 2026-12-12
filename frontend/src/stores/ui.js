import { defineStore } from 'pinia'
import { ref, reactive } from 'vue'
import { api } from '../services/api'

export const useUIStore = defineStore('ui', () => {
  const toasts = ref([])

  function showToast(text, type = 'error', duration = 2000) {
    const id = Date.now() + Math.random()
    const toast = reactive({ id, text, type, show: false })
    toasts.value.push(toast)
    setTimeout(() => { toast.show = true }, 50)
    setTimeout(() => {
      toast.show = false
      setTimeout(() => {
        const idx = toasts.value.findIndex(t => t.id === id)
        if (idx !== -1) toasts.value.splice(idx, 1)
      }, 400)
    }, duration)
  }

  const isClickThrough = ref(false)

  const showSettings = ref(false)
  const activeTab = ref('api')
  const availableModels = ref([])
  const isLoadingModels = ref(false)
  const isTestingConnection = ref(false)
  const connectionStatus = ref(null)


  function quit() {
    api.quit()
  }

  return {
    toasts, showToast,
    isClickThrough,
    showSettings, activeTab, availableModels, isLoadingModels,
    isTestingConnection, connectionStatus,
    quit,
  }
})
