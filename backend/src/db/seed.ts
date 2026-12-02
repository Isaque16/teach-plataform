import { and, eq } from 'drizzle-orm'
import db, { connection } from './connection'
import { env } from '@/env'
import {
  plans,
  profiles,
  subjects,
  teacherProfiles,
  teacherSubjects,
  users,
} from '@/db/schema'
import chalk from 'chalk'

const seedSubjects = [
  { name: 'English', slug: 'english' },
  { name: 'Mathematics', slug: 'mathematics' },
  { name: 'Physics', slug: 'physics' },
  { name: 'Music', slug: 'music' },
  { name: 'Programming', slug: 'programming' },
]

const seedPlans = [
  {
    id: 'dev-plan-starter',
    title: 'Starter',
    category: 'new' as const,
    description: 'A few lessons to get started.',
    price: '19.99',
    lessonsPerMonth: 2,
    features: ['2 lessons per month', 'Standard support'],
  },
  {
    id: 'dev-plan-popular',
    title: 'Popular',
    category: 'popular' as const,
    description: 'A regular learning routine.',
    price: '49.99',
    lessonsPerMonth: 4,
    features: ['4 lessons per month', 'Priority support'],
  },
  {
    id: 'dev-plan-intensive',
    title: 'Intensive',
    category: 'featured' as const,
    description: 'Make faster progress with weekly lessons.',
    price: '89.99',
    lessonsPerMonth: 8,
    features: ['8 lessons per month', 'Priority support'],
  },
]

const seedTeachers = [
  { firstName: 'Alex', lastName: 'Morgan', country: 'United States' },
  { firstName: 'Sofia', lastName: 'Martinez', country: 'Spain' },
  { firstName: 'Liam', lastName: 'Chen', country: 'Canada' },
  { firstName: 'Maya', lastName: 'Patel', country: 'United Kingdom' },
  { firstName: 'Noah', lastName: 'Silva', country: 'Brazil' },
]

const seedStudents = [
  { firstName: 'Jamie', lastName: 'Taylor', country: 'United States' },
  { firstName: 'Avery', lastName: 'Wilson', country: 'Canada' },
  { firstName: 'Riley', lastName: 'Brown', country: 'Australia' },
  { firstName: 'Jordan', lastName: 'Davis', country: 'Brazil' },
  { firstName: 'Casey', lastName: 'Garcia', country: 'Spain' },
]

async function seedDevelopmentData() {
  if (env.NODE_ENV !== 'development') {
    throw new Error(
      'Database seeding is only allowed when NODE_ENV=development.'
    )
  }

  const adminEmail = env.SEED_ADMIN_EMAIL

  await db.transaction(async (tx) => {
    const insertedPlans = await Promise.all(
      seedPlans.map((plan) =>
        tx
          .insert(plans)
          .values(plan)
          .onConflictDoUpdate({
            target: plans.id,
            set: {
              title: plan.title,
              category: plan.category,
              description: plan.description,
              price: plan.price,
              lessonsPerMonth: plan.lessonsPerMonth,
              features: plan.features,
              isActive: true,
            },
          })
          .returning()
      )
    )
    const [starterPlan] = insertedPlans[0]

    const insertedSubjects = await Promise.all(
      seedSubjects.map((subject) =>
        tx
          .insert(subjects)
          .values(subject)
          .onConflictDoUpdate({
            target: subjects.slug,
            set: { name: subject.name },
          })
          .returning()
      )
    )
    const subjectRows = insertedSubjects.map(([subject]) => subject)

    const [admin] = await tx
      .insert(users)
      .values({ email: adminEmail, role: 'admin' })
      .onConflictDoUpdate({
        target: users.email,
        set: { role: 'admin' },
      })
      .returning()

    await tx
      .insert(profiles)
      .values({
        userId: admin.id,
        firstName: 'Development',
        lastName: 'Admin',
        timezone: 'UTC',
      })
      .onConflictDoNothing({ target: profiles.userId })

    for (const [index, teacher] of seedTeachers.entries()) {
      const email = `teacher${index + 1}@example.test`
      const [user] = await tx
        .insert(users)
        .values({ email, role: 'teacher' })
        .onConflictDoUpdate({
          target: users.email,
          set: { role: 'teacher' },
        })
        .returning()

      await tx
        .insert(profiles)
        .values({
          userId: user.id,
          firstName: teacher.firstName,
          lastName: teacher.lastName,
          country: teacher.country,
          timezone: 'UTC',
          bio: `Experienced ${
            subjectRows[index % subjectRows.length].name
          } teacher.`,
        })
        .onConflictDoNothing({ target: profiles.userId })

      await tx
        .insert(teacherProfiles)
        .values({
          userId: user.id,
          hourlyRate: String(25 + index * 10),
          isVerified: true,
          averageRating: (4.5 + (index % 5) / 10).toFixed(2),
        })
        .onConflictDoNothing({ target: teacherProfiles.userId })

      for (const subject of [
        subjectRows[index % subjectRows.length],
        subjectRows[(index + 1) % subjectRows.length],
      ]) {
        const [existingRelation] = await tx
          .select({ teacherId: teacherSubjects.teacherId })
          .from(teacherSubjects)
          .where(
            and(
              eq(teacherSubjects.teacherId, user.id),
              eq(teacherSubjects.subjectId, subject.id)
            )
          )
          .limit(1)

        if (!existingRelation) {
          await tx.insert(teacherSubjects).values({
            teacherId: user.id,
            subjectId: subject.id,
          })
        }
      }
    }

    for (const [index, student] of seedStudents.entries()) {
      const [user] = await tx
        .insert(users)
        .values({
          email: `student${index + 1}@example.test`,
          role: 'student',
        })
        .onConflictDoUpdate({
          target: users.email,
          set: { role: 'student' },
        })
        .returning()

      await tx
        .insert(profiles)
        .values({
          userId: user.id,
          firstName: student.firstName,
          lastName: student.lastName,
          country: student.country,
          timezone: 'UTC',
          planId: starterPlan.id,
        })
        .onConflictDoUpdate({
          target: profiles.userId,
          set: { planId: starterPlan.id },
        })
    }
  })

  chalk.green('Development seed completed.')
  chalk.blue(`Default admin email: ${adminEmail}`)
  chalk.blue(
    'Sign in through the email-link flow; this account has no password.'
  )
}

seedDevelopmentData()
  .catch((error: unknown) => {
    console.error('Development seed failed:', error)
    process.exitCode = 1
  })
  .finally(() => connection.end())
