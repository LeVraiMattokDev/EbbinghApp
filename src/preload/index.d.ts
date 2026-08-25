import type { EbbinghApi } from '@lib/ipcContract'

declare global {
  interface Window {
    api: EbbinghApi
  }
}
