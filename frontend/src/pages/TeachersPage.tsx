import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { getSubjects } from '~/eden/services/profileService.ts'
import {
  getTeachers,
  type TeacherSearchFilters,
  type TeacherSearchResult,
} from '~/eden/services/teacherService.ts'
import TeacherCard from '~/features/teachers/components/TeacherCard'

type SortOrder = 'rating' | 'price'

export default function TeachersPage() {
  const [subject, setSubject] = useState('')
  const [maxPrice, setMaxPrice] = useState(200)
  const [minRating, setMinRating] = useState(0)
  const [sortOrder, setSortOrder] = useState<SortOrder>('rating')
  const [filters, setFilters] = useState<TeacherSearchFilters>({ maxPrice: 200 })
  const loadMoreRef = useRef<HTMLDivElement>(null)

  const subjectsQuery = useQuery({
    queryKey: ['subjects'],
    queryFn: getSubjects,
    staleTime: 60 * 60 * 1000,
  })

  const teachersQuery = useInfiniteQuery({
    queryKey: ['teachers', filters],
    queryFn: ({ pageParam }) => getTeachers({ ...filters, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? (lastPage.meta.nextCursor ?? undefined) : undefined,
  })

  useEffect(() => {
    const target = loadMoreRef.current
    if (!target || !teachersQuery.hasNextPage || teachersQuery.isFetchingNextPage) {
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void teachersQuery.fetchNextPage()
      },
      { rootMargin: '240px' }
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [
    teachersQuery.fetchNextPage,
    teachersQuery.hasNextPage,
    teachersQuery.isFetchingNextPage,
  ])

  const teachers = useMemo(() => {
    const loaded = teachersQuery.data?.pages.flatMap((page) => page.data) ?? []
    return [...loaded].sort((left, right) => {
      if (sortOrder === 'price') {
        return Number(left.hourlyRate) - Number(right.hourlyRate)
      }
      return (right.rating ?? -1) - (left.rating ?? -1)
    })
  }, [sortOrder, teachersQuery.data])

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFilters({
      subject: subject || undefined,
      maxPrice,
      minRating: minRating || undefined,
    })
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-9">
          <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-orange-strong">
            Find your next teacher
          </p>
          <h1 className="font-title text-4xl text-dark-blue sm:text-5xl">
            Learn from the best
          </h1>
          <p className="mt-3 max-w-2xl leading-7 text-blue-gray">
            Explore qualified teachers, compare their experience, and find the
            right fit for your learning goals.
          </p>
        </header>

        <form
          onSubmit={applyFilters}
          className="mb-8 grid gap-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-[1.2fr_1.5fr_1fr_auto]"
        >
          <label className="flex flex-col gap-2 text-sm font-semibold text-dark-blue">
            Subject
            <select
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              className="h-11 rounded-xl border border-slate-200 bg-white px-3 font-normal outline-none focus:border-orange-strong focus:ring-2 focus:ring-orange-light/40"
            >
              <option value="">All subjects</option>
              {Array.isArray(subjectsQuery.data) &&
                subjectsQuery.data.map((item) => (
                  <option key={item.id} value={item.slug}>
                    {item.name} ({item.teacherCount})
                  </option>
                ))}
            </select>
          </label>
          {subjectsQuery.isError && (
            <p role="alert" className="text-sm text-red-700 sm:col-span-2 lg:col-span-4">
              Could not load subjects. Search by other filters or reload the page.
            </p>
          )}

          <label className="flex flex-col gap-2 text-sm font-semibold text-dark-blue">
            Maximum hourly rate
            <span className="flex items-center gap-3">
              <input
                type="range"
                min="10"
                max="200"
                step="5"
                value={maxPrice}
                onChange={(event) => setMaxPrice(Number(event.target.value))}
                className="w-full accent-orange-strong"
              />
              <span className="w-16 shrink-0 text-right text-blue-gray">
                ${maxPrice}
              </span>
            </span>
          </label>

          <label className="flex flex-col gap-2 text-sm font-semibold text-dark-blue">
            Minimum rating
            <select
              value={minRating}
              onChange={(event) => setMinRating(Number(event.target.value))}
              className="h-11 rounded-xl border border-slate-200 bg-white px-3 font-normal outline-none focus:border-orange-strong focus:ring-2 focus:ring-orange-light/40"
            >
              <option value={0}>Any rating</option>
              <option value={3}>3+ stars</option>
              <option value={4}>4+ stars</option>
              <option value={4.5}>4.5+ stars</option>
            </select>
          </label>

          <button
            type="submit"
            className="self-end rounded-xl bg-orange-strong px-6 py-3 font-semibold text-white transition-colors hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-strong focus:ring-offset-2"
          >
            Apply filters
          </button>
        </form>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-blue-gray" aria-live="polite">
            {teachers.length} {teachers.length === 1 ? 'teacher' : 'teachers'} found
          </p>
          <label className="flex items-center gap-2 text-sm font-semibold text-dark-blue">
            Sort by
            <select
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as SortOrder)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 font-normal outline-none focus:border-orange-strong"
            >
              <option value="rating">Highest rated</option>
              <option value="price">Lowest price</option>
            </select>
          </label>
        </div>

        {teachersQuery.isPending && (
          <p className="rounded-2xl bg-white p-8 text-center text-blue-gray">
            Loading teachers…
          </p>
        )}
        {teachersQuery.isError && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800"
          >
            Could not load teachers. Please try again.
            <button
              type="button"
              onClick={() => void teachersQuery.refetch()}
              className="ml-3 font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {!teachersQuery.isPending && !teachersQuery.isError && teachers.length === 0 && (
          <div className="rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center">
            <h2 className="font-title text-2xl text-dark-blue">No teachers found</h2>
            <p className="mt-2 text-blue-gray">
              Try changing your subject or widening your filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubject('')
                setMaxPrice(200)
                setMinRating(0)
                setFilters({ maxPrice: 200 })
              }}
              className="mt-5 font-semibold text-orange-strong hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}

        {teachers.length > 0 && (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {teachers.map((teacher: TeacherSearchResult) => (
              <TeacherCard key={teacher.id} teacher={teacher} />
            ))}
          </div>
        )}

        <div ref={loadMoreRef} className="py-8 text-center" aria-live="polite">
          {teachersQuery.isFetchingNextPage && (
            <p className="text-blue-gray">Loading more teachers…</p>
          )}
          {teachersQuery.isFetchNextPageError && (
            <button
              type="button"
              onClick={() => void teachersQuery.fetchNextPage()}
              className="font-semibold text-orange-strong hover:underline"
            >
              Could not load more. Try again
            </button>
          )}
          {!teachersQuery.hasNextPage && teachers.length > 0 && (
            <p className="text-sm text-blue-gray">You’ve seen all matching teachers.</p>
          )}
        </div>

      </div>
    </main>
  )
}
