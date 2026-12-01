import { createContext } from 'react'

export type ToastVariant = 'error' | 'success'
export type ToastItem = {
  id: number
  message: string
  variant: ToastVariant
}

export type ToastContextValue = {
  notify: (message: string, variant?: ToastVariant) => void
  dismiss: (id: number) => void
}

export const ToastContext = createContext<ToastContextValue | null>(null)
