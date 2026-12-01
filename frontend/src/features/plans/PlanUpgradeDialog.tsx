import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Check, LoaderCircle } from 'lucide-react'

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '~/components/ui/dialog'
import { updateStudentPlan } from '~/eden/services/profileService.ts'
import { getApiErrorMessage } from '~/eden/services/authService.ts'
import { useToast } from '~/features/ui/useToast'
import { formatPlanPrice } from './formatPlanPrice'

export type LessonPlan = {
  id: string
  name: string
  title: string
  category: 'featured' | 'popular' | 'new'
  description: string
  price: number
  currency: string
  lessonsPerMonth: number
  features: string[]
  isActive: boolean
}

type PlanUpgradeDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  plan: LessonPlan | null
  currentPlanId?: string | null
  studentId: string
}

export default function PlanUpgradeDialog({
  open,
  onOpenChange,
  plan,
  currentPlanId,
  studentId,
}: PlanUpgradeDialogProps) {
  const queryClient = useQueryClient()
  const { notify } = useToast()
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: (planId: string) => updateStudentPlan(studentId, planId),
    onSuccess: async () => {
      if (!plan) return
      await queryClient.invalidateQueries({ queryKey: ['student-plan-profile'] })
      await queryClient.invalidateQueries({ queryKey: ['profile'] })
      notify(`Your plan has been changed to ${plan.name}.`)
      onOpenChange(false)
    },
    onError: (error: unknown) => {
      setErrorMessage(
        getApiErrorMessage(error, 'Could not change your plan. Please try again.')
      )
    },
  })

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && mutation.isPending) return
    setErrorMessage(null)
    onOpenChange(nextOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg rounded-3xl">
        <DialogHeader>
          <DialogTitle className="font-title text-2xl text-dark-blue">
            Confirm plan change
          </DialogTitle>
          <DialogDescription>
            Your plan will be updated immediately. This MVP does not charge
            prorated amounts.
          </DialogDescription>
        </DialogHeader>

        {plan && (
          <div className="rounded-2xl bg-slate-50 p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-title text-xl text-dark-blue">
                  {plan.name}
                </h3>
                <p className="mt-1 text-sm text-blue-gray">
                  {plan.description}
                </p>
              </div>
              <p className="shrink-0 text-right">
                <span className="block text-xl font-bold text-orange-strong">
                  {formatPlanPrice(plan.price, plan.currency)}
                </span>
                <span className="text-xs text-blue-gray">per month</span>
              </p>
            </div>
            <p className="mt-4 border-t border-slate-200 pt-4 font-semibold text-dark-blue">
              {plan.lessonsPerMonth} lessons per month
            </p>
            {plan.features.length > 0 && (
              <ul className="mt-3 space-y-2">
                {plan.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-start gap-2 text-sm text-blue-gray"
                  >
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-orange-strong"
                    />
                    {feature}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {errorMessage && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {errorMessage}
          </p>
        )}

        <DialogFooter>
          <DialogClose
            disabled={mutation.isPending}
            className="rounded-xl border border-slate-200 px-4 py-2.5 font-semibold text-dark-blue hover:bg-slate-50 disabled:opacity-50"
          >
            Keep current plan
          </DialogClose>
          <button
            type="button"
            disabled={
              !plan ||
              mutation.isPending ||
              plan.id === currentPlanId
            }
            onClick={() => {
              if (!plan) return
              setErrorMessage(null)
              mutation.mutate(plan.id)
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-strong px-4 py-2.5 font-semibold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {mutation.isPending && (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
              />
            )}
            {mutation.isPending ? 'Updating…' : 'Confirm plan'}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
