import nodemailer, { type SendMailOptions, type SentMessageInfo, type Transporter } from 'nodemailer'
import { env } from '@/env'

export type MailTransportKind = 'smtp' | 'ethereal' | 'memory'

export interface OutboxMessage {
  to: string
  subject: string
  text: string
  html?: string
  sentAt: Date
}

export const outbox: OutboxMessage[] = []

function defaultTransportKind(): MailTransportKind {
  if (env.MAIL_TRANSPORT) return env.MAIL_TRANSPORT
  if (env.NODE_ENV === 'production') return 'smtp'
  if (env.NODE_ENV === 'test') return 'memory'
  return 'ethereal'
}

let transportKind: MailTransportKind = defaultTransportKind()
let transporterPromise: Promise<Transporter> | null = null

async function createTransporter(kind: MailTransportKind): Promise<Transporter> {
  switch (kind) {
    case 'smtp': {
      if (!env.SMTP_HOST) {
        throw new Error('SMTP_HOST must be configured when MAIL_TRANSPORT=smtp.')
      }

      return nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT ?? 587,
        secure: env.SMTP_SECURE ?? false,
        auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
      })
    }
    case 'ethereal': {
      const account = await nodemailer.createTestAccount()

      return nodemailer.createTransport({
        host: account.smtp.host,
        port: account.smtp.port,
        secure: account.smtp.secure,
        auth: {
          user: account.user,
          pass: account.pass,
        },
      })
    }
    case 'memory': {
      return nodemailer.createTransport({ jsonTransport: true })
    }
  }
}

function getTransporter(): Promise<Transporter> {
  if (!transporterPromise) {
    transporterPromise = createTransporter(transportKind).catch((error) => {
      // Allow a retry on the next send instead of caching the failure forever.
      transporterPromise = null
      throw error
    })
  }

  return transporterPromise
}

export function configureMailTransport(kind: MailTransportKind) {
  transportKind = kind
  transporterPromise = null
}

interface MailMessage {
  to: string
  subject: string
  text: string
  html?: string
}

export async function sendMail(message: MailMessage): Promise<SentMessageInfo> {
  const transporter = await getTransporter()

  const options: SendMailOptions = {
    from: { name: env.MAIL_FROM_NAME, address: env.MAIL_FROM_ADDRESS },
    ...message,
  }

  const info = await transporter.sendMail(options)

  if (transportKind === 'memory') {
    outbox.push({ ...message, sentAt: new Date() })
  }

  if (transportKind === 'ethereal') {
    console.info(`[mail] Preview URL: ${nodemailer.getTestMessageUrl(info)}`)
  }

  return info
}
