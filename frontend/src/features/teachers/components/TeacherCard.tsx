import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import type { TeacherSearchResult } from '~/eden/services/teacherService.ts'

export default function TeacherCard({
  teacher,
}: Readonly<{ teacher: TeacherSearchResult }>) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-lg">
      <div className="flex items-center gap-4 p-6 pb-4">
        {teacher.avatarUrl ? (
          <img
            src={teacher.avatarUrl}
            alt=""
            className="size-16 rounded-2xl object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex size-16 items-center justify-center rounded-2xl bg-orange-light/30 font-title text-2xl text-orange-strong"
          >
            {(teacher.firstName?.[0] ?? teacher.name[0] ?? 'T').toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <h2 className="truncate font-title text-xl text-dark-blue">
            {teacher.name || 'Teacher'}
          </h2>
          <div className="mt-1 flex items-center gap-1.5 text-sm text-blue-gray">
            <Star size={15} className="fill-amber-400 text-amber-400" aria-hidden="true" />
            <span>
              {teacher.rating === null ? 'New teacher' : teacher.rating.toFixed(1)}
            </span>
            {teacher.rating !== null && (
              <span>({teacher.reviewCount} reviews)</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col px-6 pb-6">
        <p className="line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-blue-gray">
          {teacher.bio || 'This teacher has not added a bio yet.'}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {teacher.subjects.slice(0, 3).map((subject) => (
            <span
              key={subject.id}
              className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-dark-blue"
            >
              {subject.name}
            </span>
          ))}
          {teacher.subjects.length > 3 && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-blue-gray">
              +{teacher.subjects.length - 3}
            </span>
          )}
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-slate-100 pt-5">
          <p className="text-sm text-blue-gray">
            Starting at
            <span className="mt-0.5 block text-lg font-bold text-orange-strong">
              ${Number(teacher.hourlyRate).toFixed(2)}
              <span className="text-xs font-normal text-blue-gray"> / lesson</span>
            </span>
          </p>
          <Link
            to={`/teachers/${teacher.id}`}
            className="rounded-xl bg-orange-strong px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-strong focus:ring-offset-2"
          >
            View profile
          </Link>
        </div>
      </div>
    </article>
  )
}
