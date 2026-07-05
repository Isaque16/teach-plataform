import db from './connection'
import { faker } from '@faker-js/faker'
import {
  users,
  profiles,
  subjects,
  teacherProfiles,
  teacherSubjects,
} from '@/db/schema'
import chalk from 'chalk'

async function main() {
  console.log(chalk.green('🌱 Iniciando o processo de seeding dinâmico...'))

  console.log(chalk.grey('🧹 Limpando dados antigos...'))
  await db.delete(teacherSubjects)
  await db.delete(teacherProfiles)
  await db.delete(profiles)
  await db.delete(users)
  await db.delete(subjects)

  console.log(chalk.white('📚 Inserindo matérias...'))
  const mockSubjects = [
    { name: 'JavaScript & TypeScript', slug: 'javascript-typescript' },
    { name: 'Cálculo Avançado', slug: 'calculo-avancado' },
    { name: 'Inglês para Negócios', slug: 'ingles-negocios' },
    { name: 'Design de Interface (UI/UX)', slug: 'ui-ux-design' },
    { name: 'Física Quântica', slug: 'fisica-quantica' },
  ]

  const insertedSubjects = await db
    .insert(subjects)
    .values(mockSubjects)
    .returning()

  console.log(chalk.white('👨‍🏫 Inserindo professores aleatórios...'))
  const TOTAL_TEACHERS = 5

  for (let i = 0; i < TOTAL_TEACHERS; i++) {
    const [user] = await db
      .insert(users)
      .values({
        email: faker.internet.email(),
        role: 'teacher',
      })
      .returning()

    await db.insert(profiles).values({
      userId: user.id,
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      avatarUrl: faker.image.avatar(),
      country: faker.location.country(),
      timezone: faker.location.timeZone(),
      bio: faker.lorem.paragraph(),
    })

    await db.insert(teacherProfiles).values({
      userId: user.id,
      hourlyRate: faker.number.float({ min: 20, max: 90, fractionDigits: 2 }).toString(),
      isVerified: faker.datatype.boolean(),
      averageRating: faker.number.float({ min: 3.5, max: 5, fractionDigits: 2 }).toString(),
    })

    const randomSubjects = faker.helpers.arrayElements(insertedSubjects, { min: 1, max: 2 })

    for (const sub of randomSubjects) {
      await db.insert(teacherSubjects).values({
        teacherId: user.id,
        subjectId: sub.id,
      })
    }
  }

  console.log(chalk.white('🎓 Inserindo estudantes aleatórios...'))
  const TOTAL_STUDENTS = 5

  for (let i = 0; i < TOTAL_STUDENTS; i++) {
    const [user] = await db
      .insert(users)
      .values({
        email: faker.internet.email(),
        role: 'student',
      })
      .returning()

    await db.insert(profiles).values({
      userId: user.id,
      firstName: faker.person.firstName(),
      lastName: faker.person.lastName(),
      avatarUrl: faker.image.avatar(),
      country: faker.location.country(),
      timezone: faker.location.timeZone(),
      bio: faker.lorem.sentence(),
    })
  }

  console.log(chalk.yellowBright('✨ Banco de dados populado com sucesso'))
  process.exit(0)
}

main().catch((err) => {
  console.error(chalk.red('❌ Erro durante o seeding:', err))
  process.exit(1)
})
