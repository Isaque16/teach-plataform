import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Crown } from 'lucide-react'
import { Link } from 'react-router-dom'

import { getProfile, getPlans } from '~/eden/services/profileService.ts'
import { useAuth } from '~/features/auth/AuthContext'
import PlanUpgradeDialog, {
  type LessonPlan,
} from '~/features/plans/PlanUpgradeDialog'
import { formatPlanPrice } from '~/features/plans/formatPlanPrice'

export default function PlansPage() {
  const { user, isLoading: isAuthLoading } = useAuth()
  const [selectedPlan, setSelectedPlan] = useState<LessonPlan | null>(null)
  const plansQuery = useQuery({
    queryKey: ['plans'],
    queryFn: getPlans,
    staleTime: 24 * 60 * 60 * 1000,
  })
  const studentProfileQuery = useQuery({
    queryKey: ['student-plan-profile', user?.id],
    queryFn: getProfile,
    enabled: user?.role === 'student',
  })

  const plans = (plansQuery.data ?? []) as LessonPlan[]
  const currentPlanId = studentProfileQuery.data?.plan?.id ?? null
  const canChangePlan =
    user?.role === 'student' && Boolean(studentProfileQuery.data?.profile)

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mx-auto mb-12 max-w-3xl text-center">
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-orange-strong">
            Simple, flexible learning
          </p>
          <h1 className="font-title text-4xl text-dark-blue sm:text-5xl">
            Find the plan that fits
          </h1>
          <p className="mx-auto mt-4 max-w-2xl leading-7 text-blue-gray">
            Choose a monthly lesson plan and learn with teachers who match your
            goals. You can change your plan whenever your needs change.
          </p>
        </header>

        {plansQuery.isPending && (
          <p className="rounded-2xl bg-white p-8 text-center text-blue-gray">
            Loading plans…
          </p>
        )}
        {plansQuery.isError && (
          <div
            role="alert"
            className="mx-auto max-w-2xl rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-red-800"
          >
            Could not load plans.
            <button
              type="button"
              onClick={() => void plansQuery.refetch()}
              className="ml-3 font-semibold underline"
            >
              Try again
            </button>
          </div>
        )}
        {!plansQuery.isPending &&
          !plansQuery.isError &&
          plans.length === 0 && (
            <p className="rounded-2xl bg-white p-8 text-center text-blue-gray">
              No active plans are available right now.
            </p>
          )}

        {plans.length > 0 && (
          <div className="grid items-stretch gap-6 md:grid-cols-2 xl:grid-cols-3">
            {plans.map((plan) => {
              const isCurrent = plan.id === currentPlanId
              const isFeatured = plan.category === 'popular'
              return (
                <article
                  key={plan.id}
                  className={`relative flex flex-col rounded-3xl border bg-white p-6 shadow-sm transition-shadow hover:shadow-lg sm:p-8 ${
                    isFeatured
                      ? 'border-orange-strong shadow-orange-strong/10'
                      : 'border-slate-200'
                  }`}
                >
                  {isFeatured && !isCurrent && (
                    <span className="absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-orange-strong px-3 py-1 text-xs font-bold text-white">
                      <Crown aria-hidden="true" size={14} />
                      Most popular
                    </span>
                  )}
                  {isCurrent && (
                    <span className="absolute -top-3 left-6 rounded-full bg-dark-blue px-3 py-1 text-xs font-bold text-white">
                      Your current plan
                    </span>
                  )}

                  <div className="mb-5">
                    <p className="text-sm font-bold uppercase tracking-[0.14em] text-orange-strong">
                      {plan.category}
                    </p>
                    <h2 className="mt-2 font-title text-2xl text-dark-blue">
                      {plan.name}
                    </h2>
                    <p className="mt-2 min-h-12 leading-6 text-blue-gray">
                      {plan.description}
                    </p>
                  </div>

                  <div className="border-b border-slate-100 pb-6">
                    <p className="flex items-baseline gap-2">
                      <span className="font-title text-4xl text-dark-blue">
                        {formatPlanPrice(plan.price, plan.currency)}
                      </span>
                      <span className="text-sm text-blue-gray">/ month</span>
                    </p>
                    <p className="mt-2 font-semibold text-orange-strong">
                      {plan.lessonsPerMonth}{' '}
                      {plan.lessonsPerMonth === 1 ? 'lesson' : 'lessons'} per
                      month
                    </p>
                  </div>

                  <ul className="my-6 flex-1 space-y-3">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2.5 text-sm leading-6 text-blue-gray"
                      >
                        <Check
                          aria-hidden="true"
                          className="mt-1 size-4 shrink-0 text-orange-strong"
                        />
                        {feature}
                      </li>
                    ))}
                    {plan.features.length === 0 && (
                      <li className="text-sm text-blue-gray">
                        Flexible lessons with qualified teachers.
                      </li>
                    )}
                  </ul>

                  {isCurrent ? (
                    <button
                      type="button"
                      disabled
                      className="w-full cursor-default rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 font-semibold text-blue-gray"
                    >
                      Current plan
                    </button>
                  ) : user?.role === 'student' ? (
                    canChangePlan ? (
                      <button
                        type="button"
                        onClick={() => setSelectedPlan(plan)}
                        className="w-full rounded-xl bg-orange-strong px-5 py-3 font-semibold text-white transition-colors hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-strong focus:ring-offset-2"
                      >
                        Choose plan
                      </button>
                    ) : studentProfileQuery.isPending ? (
                      <button
                        type="button"
                        disabled
                        className="w-full rounded-xl bg-orange-strong/60 px-5 py-3 font-semibold text-white"
                      >
                        Loading account…
                      </button>
                    ) : studentProfileQuery.isError ? (
                      <button
                        type="button"
                        onClick={() => void studentProfileQuery.refetch()}
                        className="w-full rounded-xl border border-orange-strong px-5 py-3 font-semibold text-orange-strong"
                      >
                        Retry account check
                      </button>
                    ) : (
                      <Link
                        to="/profile"
                        className="block w-full rounded-xl bg-orange-strong px-5 py-3 text-center font-semibold text-white transition-colors hover:bg-orange-700"
                      >
                        Complete your profile
                      </Link>
                    )
                  ) : isAuthLoading ? (
                    <button
                      type="button"
                      disabled
                      className="w-full rounded-xl bg-slate-200 px-5 py-3 font-semibold text-blue-gray"
                    >
                      Checking account…
                    </button>
                  ) : user ? (
                    <p className="rounded-xl bg-slate-50 px-4 py-3 text-center text-sm text-blue-gray">
                      Plans are available for student accounts.
                    </p>
                  ) : (
                    <Link
                      to="/login"
                      state={{ from: '/plans' }}
                      className="block w-full rounded-xl bg-orange-strong px-5 py-3 text-center font-semibold text-white transition-colors hover:bg-orange-700"
                    >
                      Sign in to choose
                    </Link>
                  )}
                </article>
              )
            })}
          </div>
        )}

        {user?.role === 'student' && studentProfileQuery.isError && (
          <p role="alert" className="mt-6 text-center text-sm text-red-700">
            Could not load your current plan. Retry the account check to choose a
            plan safely.
          </p>
        )}
      </div>

      <PlanUpgradeDialog
        open={Boolean(selectedPlan)}
        onOpenChange={(open) => {
          if (!open) setSelectedPlan(null)
        }}
        plan={selectedPlan}
        currentPlanId={currentPlanId}
        studentId={user?.role === 'student' ? user.id : ''}
      />
    </main>
  )
}
