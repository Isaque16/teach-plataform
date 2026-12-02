import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_BASE_URL: z.url().min(1),
  /** Public URL of the frontend app. Auth links point to `${FRONTEND_URL}/verify-email`. */
  FRONTEND_URL: z.url().default('http://localhost:8080'),
  DATABASE_URL: z.url().min(1),
  JWT_SECRET_KEY: z.string().min(1),
  SEED_ADMIN_EMAIL: z
    .email()
    .default('admin@example.test')
    .transform((email) => email.trim().toLowerCase()),

  MAIL_TRANSPORT: z.enum(['smtp', 'ethereal', 'memory']).optional(),
  MAIL_FROM_NAME: z.string().default('Teach Platform'),
  MAIL_FROM_ADDRESS: z.email().default('hi@teachplatform.com'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
})

export const env = envSchema.parse(process.env)
