# 🏗️ Teach Platform MVP - Arquitetura & Fluxos

## 🎯 Visão Geral do Sistema

```
┌─────────────────────────────────────────────────────────────────────┐
│                      TEACH PLATFORM - MVP                           │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│   ┌──────────────┐         ┌─────────────┐      ┌────────────────┐  │
│   │   FRONTEND   │◄───────►│   BACKEND   │◄────►│   DATABASE     │  │
│   │  (React)     │ APIs    │  (Elysia)   │      │  (PostgreSQL)  │  │
│   └──────────────┘         └─────────────┘      └────────────────┘  │
│                                                                      │
│   ┌──────────────────────────────────────────────────────────────┐  │
│   │                    EXTERNAL SERVICES                         │  │
│   │  ├─ Email (Nodemailer)                                      │  │
│   │  ├─ Payment (Future)                                        │  │
│   │  └─ Analytics (Optional)                                    │  │
│   └──────────────────────────────────────────────────────────────┘  │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 🔄 Fluxo de Autenticação

```
┌─────────────────────────────────────────────────────────────────────┐
│                    AUTHENTICATION FLOW                               │
└─────────────────────────────────────────────────────────────────────┘

1. USER SIGNUP/LOGIN
   ┌──────────┐
   │  Frontend│─ Enter email
   └────┬─────┘
        │
        └──► POST /api/send-auth-link
             ├─ Validate email
             ├─ Generate JWT (15min)
             └─ Send email with link
                 http://frontend/verify-email?token=XXX

2. EMAIL VERIFICATION
   ┌──────────┐
   │   Email  │─ User clicks link
   └────┬─────┘
        │
        └──► Frontend extracts token from URL
             └──► GET /verify-email?token=XXX

3. TOKEN EXCHANGE
   ┌─────────────────┐
   │  VerifyEmail    │─ Call POST /authenticate-from-link
   │   Component     │  {token, accountType}
   └────┬────────────┘
        │
        └──► Backend:
             ├─ Validate JWT (not expired)
             ├─ Find or create User
             ├─ Generate session JWT (7 days)
             └─ Return sessionToken

4. AUTHENTICATED SESSION
   ┌──────────┐
   │ Frontend │─ Store token in localStorage
   └────┬─────┘
        │
        └──► All future requests include:
             Header: Authorization: Bearer <token>

5. API MIDDLEWARE
   ┌──────────────┐
   │   Backend    │─ requireAuth middleware:
   └────┬─────────┘
        ├─ Extract token from header
        ├─ Validate JWT
        ├─ Attach user to context
        └─ Allow/deny request
```

---

## 👤 Fluxo de Perfis de Usuário

```
┌─────────────────────────────────────────────────────────────────────┐
│                    USER PROFILE FLOW                                 │
└─────────────────────────────────────────────────────────────────────┘

STUDENT PATH:
┌──────────┐
│Signup    │◄─ Type: "student"
│(Select  │
│ type)   │
└────┬─────┘
     │
     ▼
┌──────────────────────────────────────┐
│ StudentProfilePage                   │
├──────────────────────────────────────┤
│ Form:                                │
│  • Name, Bio, Avatar                 │
│  • Select Plan                       │
│                                      │
│ Display:                             │
│  • Upcoming bookings                 │
│  • Reviews received                  │
│  • Current plan info                 │
└──────────────────────────────────────┘

─────────────────────────────────────────────────────────────────────

TEACHER PATH:
┌──────────┐
│Signup    │◄─ Type: "teacher"
│(Select  │
│ type)   │
└────┬─────┘
     │
     ▼
┌──────────────────────────────────────┐
│ TeacherProfilePage                   │
├──────────────────────────────────────┤
│ Form:                                │
│  • Name, Bio, Avatar                 │
│  • Hourly Rate                       │
│  • Subjects/Specialties              │
│  • Availability Schedule             │
│                                      │
│ Display:                             │
│  • Upcoming bookings with students   │
│  • Reviews from students             │
│  • Statistics (rating, students...)  │
└──────────────────────────────────────┘

─────────────────────────────────────────────────────────────────────

SHARED: GET /api/profile
Returns:
{
  id: "user-123",
  email: "user@example.com",
  type: "student" | "teacher",
  profile: { name, bio, avatar },
  plan: { id, name, lessonsPerMonth }  // if student
}
```

---

## 🔍 Fluxo de Busca de Professores

```
┌─────────────────────────────────────────────────────────────────────┐
│               FIND TEACHERS FLOW                                     │
└─────────────────────────────────────────────────────────────────────┘

1. HOMEPAGE / EXPLORE
   ┌─────────────────┐
   │ Home Page       │
   │ "Find Teachers" │
   │ Button          │
   └────┬────────────┘
        │
        ▼

2. TEACHERS PAGE
   ┌──────────────────────────────────────┐
   │ TeachersPage                         │
   ├──────────────────────────────────────┤
   │ GET /api/teachers                    │
   │ ├─ Query: subject, maxPrice          │
   │ │         minRating, cursor          │
   │ └─ Returns: [teachers]               │
   │                                      │
   │ FILTERS:                             │
   │ ├─ Subject dropdown                  │
   │ ├─ Price slider                      │
   │ ├─ Rating filter                     │
   │ ├─ Search by name                    │
   │ └─ Sort: rating/price/recent         │
   │                                      │
   │ DISPLAY:                             │
   │ ├─ Grid of teacher cards             │
   │ ├─ Avatar, name, rating, price       │
   │ ├─ Infinite scroll                   │
   │ └─ Click card → detail page          │
   └──────────────────────────────────────┘
        │
        ▼

3. TEACHER DETAIL PAGE
   ┌──────────────────────────────────────┐
   │ TeacherDetailPage (/teachers/:id)    │
   ├──────────────────────────────────────┤
   │ GET /api/teachers/:id                │
   │ GET /api/reviews?targetUserId=:id    │
   │ GET /api/availabilities?teacherId=id │
   │                                      │
   │ DISPLAY:                             │
   │ ├─ Full profile (bio, rate, etc)     │
   │ ├─ Subjects/specialties              │
   │ ├─ Avg rating + review count         │
   │ ├─ Reviews list (recent)             │
   │ ├─ Calendar with availability        │
   │ └─ "Book Lesson" button              │
   └──────────────────────────────────────┘
        │
        ▼

4. BOOKING CALENDAR
   ┌──────────────────────────────────────┐
   │ BookingCalendar Component            │
   ├──────────────────────────────────────┤
   │ Shows:                               │
   │ ├─ Month calendar                    │
   │ ├─ Dates with availability           │
   │ ├─ Click date → time slots           │
   │ ├─ Select slot → confirm dialog      │
   │ └─ Validate plan & submit            │
   │                                      │
   │ POST /api/bookings                   │
   │ {teacherId, availabilityId,          │
   │  scheduledAt}                        │
   └──────────────────────────────────────┘
```

---

## 📅 Fluxo de Agendamento

```
┌─────────────────────────────────────────────────────────────────────┐
│               BOOKING FLOW                                           │
└─────────────────────────────────────────────────────────────────────┘

STUDENT SIDE:
┌──────────────────────────────────────────┐
│ 1. Browse Teachers                       │
│    └─ Find Teacher Detail                │
└────────┬─────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────┐
│ 2. Check Availability                    │
│    └─ GET /api/availabilities            │
│       Show calendar with open slots      │
└────────┬─────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────┐
│ 3. Validate Plan                         │
│    └─ Check student plan limits          │
│       Lessons used vs. available         │
└────────┬─────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────┐
│ 4. Book Lesson                           │
│    └─ POST /api/bookings                 │
│       {teacherId, availabilityId}        │
│       Creates booking record             │
└────────┬─────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────┐
│ 5. See Booking                           │
│    └─ GET /api/bookings                  │
│       Shows in StudentBookingsPage       │
│       Upcoming | Completed | Cancelled   │
└──────────────────────────────────────────┘

TEACHER SIDE:
┌──────────────────────────────────────────┐
│ 1. Create Availabilities                 │
│    └─ Set time slots on profile          │
│       When available to teach            │
└────────┬─────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────┐
│ 2. See Bookings                          │
│    └─ GET /api/bookings                  │
│       Shows in TeacherBookingsPage       │
│       With student info                  │
└────────┬─────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────┐
│ 3. After Lesson                          │
│    └─ Can evaluate student if needed     │
│       POST /api/reviews                  │
└──────────────────────────────────────────┘
```

---

## ⭐ Fluxo de Avaliações

```
┌─────────────────────────────────────────────────────────────────────┐
│               REVIEW FLOW                                            │
└─────────────────────────────────────────────────────────────────────┘

AFTER LESSON:
┌──────────────────────────────────────────┐
│ Booking Status: COMPLETED                │
│                                          │
│ Student or Teacher can:                  │
│ ├─ See "Review" button                   │
│ └─ Click to open ReviewForm              │
└────────┬─────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────┐
│ ReviewForm Component                     │
├──────────────────────────────────────────┤
│ Inputs:                                  │
│ ├─ Star rating (1-5 stars)              │
│ └─ Optional comment textarea            │
│                                          │
│ Validation:                              │
│ ├─ Rating required                       │
│ ├─ Check they had a booking together     │
│ └─ Prevent multiple reviews same booking│
└────────┬─────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────┐
│ POST /api/reviews                        │
│ {targetUserId, bookingId,                │
│  rating, comment}                        │
└────────┬─────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────┐
│ Update Teacher Rating                    │
│ ├─ Recalculate avg rating                │
│ ├─ Update in cache                       │
│ └─ Used in teacher search                │
└────────┬─────────────────────────────────┘
         │
         ▼
┌──────────────────────────────────────────┐
│ Display Review                           │
│ ├─ On TeacherDetailPage                  │
│ ├─ On StudentProfilePage                 │
│ └─ Show name, rating, comment, date      │
└──────────────────────────────────────────┘
```

---

## 💰 Fluxo de Planos

```
┌─────────────────────────────────────────────────────────────────────┐
│               SUBSCRIPTION PLANS FLOW                                │
└─────────────────────────────────────────────────────────────────────┘

1. VIEW PLANS
   ┌──────────────────────────────────────┐
   │ PlansPage                            │
   ├──────────────────────────────────────┤
   │ GET /api/plans                       │
   │                                      │
   │ Display 3 plans:                     │
   │ ┌─────────────┐ ┌────────┐ ┌────────┐
   │ │  Starter    │ │ Pro    │ │Premium │
   │ │ $9.99/mo    │ │$19.99  │ │$49.99  │
   │ │ 4 lessons   │ │8 less  │ │20 less │
   │ │             │ │        │ │        │
   │ │ [Choose]    │ │[Choose]│ │[Choose]│
   │ └─────────────┘ └────────┘ └────────┘
   │                                      │
   │ Current user: Highlight current plan │
   └──────────────────────────────────────┘
        │
        ▼

2. SELECT PLAN (Student)
   ┌──────────────────────────────────────┐
   │ Click "Choose" button                │
   │ └─ Open PlanUpgradeDialog            │
   │    ├─ Show pricing details           │
   │    ├─ Show lessons/month             │
   │    └─ Confirm button                 │
   └────────┬─────────────────────────────┘
        │
        ▼

3. UPDATE PLAN (Backend)
   ┌──────────────────────────────────────┐
   │ PUT /api/students/:id/plan           │
   │ {planId: "plan-2"}                   │
   │                                      │
   │ Backend:                             │
   │ ├─ Validate ownership                │
   │ ├─ Validate plan exists              │
   │ ├─ Update student profile            │
   │ ├─ Reset lesson counter              │
   │ └─ Check if needs cancel bookings    │
   └────────┬─────────────────────────────┘
        │
        ▼

4. SUCCESS
   ┌──────────────────────────────────────┐
   │ Show success message                 │
   │ Update profile to show new plan      │
   │ Reset available lessons counter      │
   └──────────────────────────────────────┘

VALIDATION RULES:
• When booking: Check if student has lessons remaining
  - Lessons used < plan.lessonsPerMonth
• When downgrading: Check if has bookings exceed new limit
  - If yes: Ask to cancel some or upgrade anyway
```

---

## 📊 Database Schema Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                      ENTITIES                                        │
└──────────────────────────────────────────────────────────────────────┘

USERS
├─ id (PK)
├─ email (UNIQUE)
├─ type: "student" | "teacher"
└─ createdAt

PROFILES
├─ id (PK)
├─ userId (FK → USERS)
├─ firstName
├─ lastName
├─ bio
├─ avatarUrl
├─ country
├─ timezone
└─ planId (optional FK → PLANS; used by students)

TEACHERS (extends PROFILES)
├─ hourlyRate
└─ Relationships:
   ├─ subjects (many-to-many)
   ├─ availabilities
   └─ bookings

STUDENTS (extends PROFILES)
├─ lessonsUsedThisMonth
└─ Relationships:
   └─ bookings

PLANS
├─ id (PK)
├─ name
├─ price
├─ lessonsPerMonth
└─ features (JSON)

SUBJECTS
├─ id (PK)
├─ name
├─ slug
└─ description

TEACHER_SUBJECTS
├─ teacherId (FK)
├─ subjectId (FK)
└─ (junction table)

AVAILABILITIES
├─ id (PK)
├─ teacherId (FK → TEACHERS)
├─ dayOfWeek (0-6)
├─ startTime
├─ endTime
├─ isBooked (boolean)
└─ bookedAt (nullable)

BOOKINGS
├─ id (PK)
├─ studentId (FK → USERS)
├─ teacherId (FK → USERS)
├─ availabilityId (FK)
├─ scheduledAt
├─ status: "scheduled" | "completed" | "cancelled"
├─ createdAt
└─ cancelledAt (nullable)

REVIEWS
├─ id (PK)
├─ fromUserId (FK → USERS)
├─ toUserId (FK → USERS)
├─ bookingId (FK → BOOKINGS)
├─ rating (1-5)
├─ comment (nullable)
├─ createdAt
└─ CONSTRAINT: one review per booking pair
```

---

## 🔌 API Endpoints Summary

```
┌──────────────────────────────────────────────────────────────────────┐
│                    API ENDPOINTS                                     │
└──────────────────────────────────────────────────────────────────────┘

AUTHENTICATION (No Auth Required)
├─ POST   /api/send-auth-link              Send email link
├─ POST   /api/authenticate-from-link      Confirm & get token
└─ POST   /api/sign-out                    Logout

USER PROFILES (Requires Auth)
├─ GET    /api/profile                     Get current user
├─ PUT    /api/profile                     Update profile
├─ GET    /api/teachers/:id                Teacher details
└─ PUT    /api/teachers/:id                Update teacher profile

SUBJECTS
├─ GET    /api/subjects                    List all subjects
└─ GET    /api/subjects/:id                Subject details

SEARCH & DISCOVERY
├─ GET    /api/teachers                    Search teachers
│          Query: subject, maxPrice, minRating, cursor
└─ GET    /api/availabilities             List available slots
              Query: teacherId, startDate, endDate

BOOKINGS (Requires Auth)
├─ POST   /api/bookings                    Create booking
├─ GET    /api/bookings                    List user bookings
├─ GET    /api/bookings/:id                Booking details
├─ PATCH  /api/bookings/:id/confirm        Confirm pending booking (teacher)
└─ PATCH  /api/bookings/:id/cancel         Cancel booking

REVIEWS (Requires Auth)
├─ POST   /api/reviews                     Create review
├─ GET    /api/reviews                     List reviews
│          Query: targetUserId, limit, cursor
└─ GET    /api/reviews/:id                 Review details

PLANS
├─ GET    /api/plans                       List plans
└─ PUT    /api/students/:id/plan           Update student plan
```

---

## 🔒 Authentication & Security

```
┌──────────────────────────────────────────────────────────────────────┐
│                    SECURITY LAYERS                                   │
└──────────────────────────────────────────────────────────────────────┘

1. EMAIL VERIFICATION
   ├─ Magic link with JWT (15min expiry)
   └─ One-time use after verification

2. SESSION TOKEN
   ├─ JWT with 7-day expiry
   ├─ Stored in localStorage (frontend)
   ├─ Sent in Authorization header
   └─ Optional: httpOnly cookie (more secure)

3. MIDDLEWARE VALIDATION
   ├─ Check token on every protected request
   ├─ Validate JWT signature
   ├─ Check expiry
   ├─ Verify user still exists
   └─ Attach user to context

4. OWNERSHIP VALIDATION
   ├─ User can only access own data
   ├─ Teachers can only manage own availabilities
   ├─ Students can only manage own bookings
   └─ Check before update/delete operations

5. RATE LIMITING
   ├─ 3 auth attempts per email per hour
   ├─ Prevent brute force
   └─ Optional: API call limits per user

6. DATA VALIDATION
   ├─ Validate all inputs with Zod
   ├─ Sanitize strings
   ├─ Validate numeric ranges
   └─ Check referential integrity
```

---

## 🚀 Deployment Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                    PRODUCTION SETUP                                  │
└──────────────────────────────────────────────────────────────────────┘

FRONTEND (Vercel)
├─ Git: GitHub push → auto-build
├─ Build: npm run build
├─ Deploy: dist/ folder
├─ Env: VITE_API_BASE_URL → backend URL
└─ Domain: teach-platform.vercel.app

BACKEND (Railway/Render)
├─ Git: GitHub push → auto-build
├─ Build: bun run build (if needed)
├─ Database: PostgreSQL (Railway/AWS RDS)
├─ Env:
│  ├─ DATABASE_URL
│  ├─ JWT_SECRET
│  ├─ FRONTEND_URL
│  └─ SMTP credentials
└─ Domain: teach-api.railway.app

EMAIL SERVICE
├─ Provider: Gmail SMTP / SendGrid
├─ Template: Auth link email
├─ Configuration: .env variables
└─ Testing: Mailhog (dev) or real service (prod)

MONITORING (Optional)
├─ Error tracking: Sentry
├─ Logging: CloudWatch
└─ Uptime: StatusPage
```

---

## 📈 Performance Targets

```
• Frontend:
  ├─ Bundle size: < 500KB
  ├─ LCP (Largest Contentful Paint): < 2.5s
  ├─ CLS (Cumulative Layout Shift): < 0.1
  └─ FID (First Input Delay): < 100ms

• Backend:
  ├─ Response time: < 200ms (p95)
  ├─ Database queries: < 100ms
  ├─ Availability: 99.5%
  └─ RPS capacity: 100+ requests/sec

• Database:
  ├─ Query optimization
  ├─ Proper indexing
  ├─ Connection pooling
  └─ Backup strategy
```

---

## 🎯 Summary

O Teach Platform MVP é um sistema completo de conexão entre alunos e professores com:

✅ **Autenticação**: Email magic links  
✅ **Perfis**: Alunos e professores com dados completos  
✅ **Descoberta**: Busca e filtro de professores  
✅ **Agendamento**: Sistema de bookings com calendário  
✅ **Avaliações**: Reviews 5-star entre usuários  
✅ **Planos**: Subscriptions com limite de aulas  
✅ **Escalabilidade**: Arquitetura pronta para crescer  

**Timeline**: ~6 semanas | **Esforço**: ~150 horas  

---

**Documento Criado**: October 3, 2026  
**Versão**: 1.0  
**Status**: 🟢 Pronto para Referência  
