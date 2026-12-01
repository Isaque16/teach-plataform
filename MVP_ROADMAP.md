# 🗺️ Teach Platform MVP - Roadmap Detalhado

## 📋 Visão Geral

Este documento é um guia de desenvolvimento completo para levar o Teach Platform MVP para produção. Está dividido em **3 fases**, com tarefas organizadas por **prioridade** e separadas entre **Frontend** e **Backend**.

---

## 🎯 Objetivo do MVP

Um MVP funcional onde:
- ✅ Usuários podem se registrar (alunos/professores)
- ✅ Podem fazer login
- ✅ Alunos exploram e encontram professores
- ✅ Alunos veem planos de assinatura
- ✅ Alunos agendamem aulas com professores
- ✅ Sistema de avaliações funcionando
- ✅ Professores gerenciam sua disponibilidade

---

## 📅 Estrutura de Fases

```
FASE 1: Autenticação & Fundação (Semana 1-2)
├─ Backend: Auth completo
├─ Frontend: Login/Signup
└─ Deployment base

FASE 2: Core Features (Semana 3-5)
├─ Busca de Professores
├─ Agendamento de Aulas
├─ Sistema de Avaliações
└─ Perfil do Usuário

FASE 3: Polish & Deploy (Semana 6)
├─ Testes
├─ Bugs fixes
├─ Otimizações
└─ Deploy produção
```

---

---

# 🔐 FASE 1: AUTENTICAÇÃO & FUNDAÇÃO

## ⚙️ BACKEND - FASE 1

### PRIORIDADE 1️⃣: Autenticação Email-Link (Essencial)

#### Task 1.1: Melhorar Email Authentication Flow
**Dependência**: Nodemailer configurado  
**Tempo Estimado**: 4 horas  
**Descrição**: O endpoint `/send-auth-link` deve funcionar completamente

**Checklist**:
- [ ] Validar email na request
- [ ] Gerar token JWT único
- [ ] Criar link de autenticação: `http://frontend-url/verify-email?token=XXX`
- [ ] Enviar email com link de forma segura
- [ ] Testar com diferentes emails
- [ ] Logs de debug para troubleshooting
- [ ] Rate limiting (máx 3 tentativas por email/hora)

**Arquivo**: `backend/src/http/routes/sendAuthLink.ts`

**Código de referência**:
```typescript
// Enviar link por email
const token = generateJWT(email, "15m") // 15 min expiry
const verifyLink = `${process.env.FRONTEND_URL}/verify-email?token=${token}`
await sendEmail(email, "Your Auth Link", verifyLink)
```

**Testes**:
```bash
POST http://localhost:3333/api/send-auth-link
Content-Type: application/json
{
  "email": "user@example.com"
}
# Response: { success: true, message: "Check your email" }
```

---

#### Task 1.2: Implementar Email Verification
**Dependência**: Task 1.1 completo  
**Tempo Estimado**: 3 horas  
**Descrição**: Criar endpoint que confirma token e retorna JWT session

**Checklist**:
- [ ] Receber token da URL
- [ ] Validar JWT (não expirado)
- [ ] Buscar ou criar usuário por email
- [ ] Se novo usuário, definir tipo (student/teacher)
- [ ] Retornar JWT de sessão longa (7 dias)
- [ ] Armazenar token em cookie seguro (httpOnly)
- [ ] Redirecionar para `/profile` após sucesso

**Arquivo**: `backend/src/http/routes/authenticateFromLink.ts`

**Código de referência**:
```typescript
// Verificar token e criar sessão
const decoded = verifyJWT(token)
let user = await db.query.users.findFirst({ 
  where: (u) => eq(u.email, decoded.email) 
})

if (!user) {
  user = await db.insert(users).values({
    id: generateId(),
    email: decoded.email,
    type: accountType, // from request body or default 'student'
    createdAt: new Date()
  })
}

const sessionToken = generateJWT(user.id, "7d")
return { sessionToken, user }
```

**Testes**:
```bash
POST http://localhost:3333/api/authenticate-from-link
Content-Type: application/json
{
  "token": "jwt_token_from_email",
  "accountType": "student"
}
# Response: { sessionToken: "...", user: { id, email, type } }
```

---

#### Task 1.3: Middleware de Autenticação
**Dependência**: Task 1.2 completo  
**Tempo Estimado**: 2 horas  
**Descrição**: Criar middleware que valida JWT em endpoints protegidos

**Checklist**:
- [ ] Extrair token do header `Authorization: Bearer <token>`
- [ ] Validar JWT
- [ ] Rejeitar com 401 se inválido ou expirado
- [ ] Adicionar `context.user` com dados do usuário
- [ ] Documentar uso em todos endpoints privados

**Arquivo**: `backend/src/http/auth.ts` (já existe, expandir)

**Código de referência**:
```typescript
export const requireAuth = async (context: Context) => {
  const token = context.request.headers.get("Authorization")?.split(" ")[1]
  
  if (!token) {
    throw new Error("Unauthorized", { status: 401 })
  }
  
  const decoded = verifyJWT(token)
  const user = await db.query.users.findFirst({ 
    where: (u) => eq(u.id, decoded.userId)
  })
  
  if (!user) throw new Error("User not found", { status: 401 })
  
  context.user = user
  return user
}
```

---

### PRIORIDADE 2️⃣: User Profiles (Crítico)

#### Task 1.4: GET /api/profile
**Dependência**: Task 1.3 completo  
**Tempo Estimado**: 2 horas  
**Descrição**: Retornar dados do usuário autenticado

**Checklist**:
- [ ] Proteger com middleware `requireAuth`
- [ ] Retornar user com relacionamentos (profile, plans, etc)
- [ ] Incluir tipo de usuário (student/teacher)
- [ ] Incluir dados de plano se aplicável

**Arquivo**: `backend/src/http/routes/getProfile.ts`

**Resposta esperada**:
```json
{
  "id": "user-123",
  "email": "user@example.com",
  "type": "student",
  "profile": {
    "name": "John Doe",
    "avatar": "url",
    "bio": "..."
  },
  "plan": {
    "id": "plan-1",
    "name": "Basic",
    "lessonsPerMonth": 4
  }
}
```

---

#### Task 1.5: Create/Update Student Profile
**Dependência**: Task 1.4 completo  
**Tempo Estimado**: 3 horas  
**Descrição**: Endpoint para alunos completarem seu perfil

**Checklist**:
- [ ] POST/PUT `/api/profile`
- [ ] Validar dados (name, bio, avatar)
- [ ] Criar ou atualizar em tabela `profiles`
- [ ] Selecionar plano de assinatura
- [ ] Validar se plano existe

**Arquivo**: `backend/src/http/routes/userProfilesRoute.ts`

**Request**:
```json
{
  "name": "John Doe",
  "bio": "Learning JavaScript",
  "avatar": "url",
  "planId": "plan-1"
}
```

---

#### Task 1.6: Create/Update Teacher Profile
**Dependência**: Task 1.4 completo  
**Tempo Estimado**: 4 horas  
**Descrição**: Endpoint para professores criarem seu perfil

**Checklist**:
- [ ] POST/PUT `/api/teachers` (self)
- [ ] Campos: name, bio, avatar, hourlyRate, bio, subjects
- [ ] Validar subjects existem
- [ ] Criar relacionamento `teacher_subjects`
- [ ] Validar hourlyRate (número positivo)

**Arquivo**: `backend/src/http/routes/teachersRoute.ts` (estender)

**Request**:
```json
{
  "name": "Jane Smith",
  "bio": "5 years experience in JavaScript",
  "avatar": "url",
  "hourlyRate": "50",
  "subjects": ["javascript", "react"]
}
```

---

### PRIORIDADE 3️⃣: Teste de Endpoints
**Tempo Estimado**: 2 horas

#### Task 1.7: Testar Auth Flow Completo
**Checklist**:
- [ ] Registrar novo usuário (email)
- [ ] Receber link por email
- [ ] Clicar link e receber JWT
- [ ] Usar JWT em endpoints protegidos
- [ ] Testar expiração de token
- [ ] Testar erro com token inválido

---

## 🎨 FRONTEND - FASE 1

### PRIORIDADE 1️⃣: Autenticação Completa

#### Task 2.1: Configurar Cliente API (Eden)
**Tempo Estimado**: 2 horas  
**Descrição**: Setup type-safe API client com Elysia Eden

**Checklist**:
- [ ] Criar `src/eden/client.ts`
- [ ] Exportar `api` client com tipos do backend
- [ ] Configurar base URL
- [ ] Adicionar interceptor para token JWT
- [ ] Gerenciar token em localStorage/sessionStorage

**Arquivo**: `src/eden/client.ts`

**Código**:
```typescript
import { treaty } from "@elysia/eden"
import type { App } from "../../../backend/src/http/server"

export const api = treaty<App>(
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3333/api",
  {
    fetch: {
      credentials: "include", // cookies
    },
    headers: {
      Authorization: () => {
        const token = localStorage.getItem("auth_token")
        return token ? `Bearer ${token}` : ""
      }
    }
  }
)
```

---

#### Task 2.2: Criar AuthContext
**Tempo Estimado**: 3 horas  
**Descrição**: Context global para gerenciar autenticação

**Checklist**:
- [ ] Criar `src/contexts/AuthContext.tsx`
- [ ] Provider com user state
- [ ] Login function
- [ ] Logout function
- [ ] useAuth hook customizado
- [ ] Persistir token em storage
- [ ] Auto-login ao recarregar página

**Arquivo**: `src/contexts/AuthContext.tsx`

**Estrutura**:
```typescript
interface User {
  id: string
  email: string
  type: "student" | "teacher"
  profile?: UserProfile
}

interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (email: string) => Promise<void>
  logout: () => Promise<void>
}
```

---

#### Task 2.3: Implementar LoginPage
**Tempo Estimado**: 4 horas  
**Descrição**: Página de login com email magic link

**Checklist**:
- [ ] Form com email input
- [ ] Loading state
- [ ] Submit envia email para `/api/send-auth-link`
- [ ] Success message: "Check your email"
- [ ] Link em email leva para `/verify-email`
- [ ] Mostrar página de verificação
- [ ] Após verificação, ir para profile

**Arquivo**: `src/pages/LoginPage.tsx`

**Flow**:
1. User entra email
2. Clica "Send Link"
3. API envia email
4. Página mostra "Check your email"
5. User clica link do email
6. Vai para `/verify-email?token=XXX`
7. Frontend valida e armazena token
8. Redireciona para `/profile`

---

#### Task 2.4: Implementar SignUpPage (Expandir)
**Tempo Estimado**: 4 horas  
**Descrição**: Upgrade SignUpPage para signup completo

**Checklist**:
- [ ] Form com email, password (opcional), accountType
- [ ] Validação de email
- [ ] Radio buttons: Student / Teacher
- [ ] Submit envia para `/api/send-auth-link`
- [ ] Mesmo flow de verification
- [ ] Após verificação, ir para profile edit

**Arquivo**: `src/pages/SignUpPage.tsx` (expandir existente)

---

#### Task 2.5: Criar VerifyEmailPage
**Novo arquivo** - `src/pages/VerifyEmailPage.tsx`  
**Tempo Estimado**: 2 horas

**Checklist**:
- [ ] Extrair token da URL (`?token=XXX`)
- [ ] Auto-submit para `/api/authenticate-from-link`
- [ ] Mostrar loading
- [ ] Em sucesso, salvar token em localStorage
- [ ] Redirecionar para `/profile`
- [ ] Em erro, mostrar mensagem
- [ ] Link para re-enviar email

**Código**:
```typescript
export default function VerifyEmailPage() {
  const { login } = useAuth()
  const { token } = useSearchParams()
  
  useEffect(() => {
    if (token) {
      login(token)
    }
  }, [token])
  
  return <div>Verificando email...</div>
}
```

---

### PRIORIDADE 2️⃣: User Profile Pages

#### Task 2.6: Criar StudentProfilePage (Novo)
**Tempo Estimado**: 5 horas  
**Descrição**: Página para alunos editarem perfil e escolher plano

**Checklist**:
- [ ] Página protegida (requer autenticação)
- [ ] Form com: name, bio, avatar
- [ ] Select planos disponíveis
- [ ] Mostrar plano atual
- [ ] Botão upgrade plano
- [ ] Preview de aulas agendadas
- [ ] Listar avaliações recebidas

**Arquivo**: `src/pages/StudentProfilePage.tsx`

---

#### Task 2.7: Criar TeacherProfilePage (Novo)
**Tempo Estimado**: 6 horas  
**Descrição**: Página para professores gerenciarem perfil

**Checklist**:
- [ ] Página protegida
- [ ] Form: name, bio, avatar, hourlyRate
- [ ] Multi-select de subjects/especialidades
- [ ] Gerenciar disponibilidades
- [ ] Ver aulas agendadas
- [ ] Ver avaliações recebidas
- [ ] Ver estatísticas (total alunos, aulas, rating)

**Arquivo**: `src/pages/TeacherProfilePage.tsx`

---

### PRIORIDADE 3️⃣: Componentes Reutilizáveis

#### Task 2.8: Criar ProtectedRoute Component
**Tempo Estimado**: 1 hora

**Arquivo**: `src/components/ProtectedRoute.tsx`

**Código**:
```typescript
export function ProtectedRoute({ children, allowTypes }) {
  const { user, isLoading } = useAuth()
  
  if (isLoading) return <LoadingSpinner />
  if (!user) return <Navigate to="/login" />
  if (allowTypes && !allowTypes.includes(user.type)) {
    return <Navigate to="/" />
  }
  
  return children
}
```

---

#### Task 2.9: Criar Loading & Error Components
**Tempo Estimado**: 2 horas

**Checklist**:
- [ ] `<LoadingSpinner />` component
- [ ] `<ErrorMessage />` component
- [ ] `<SuccessMessage />` component
- [ ] Toast/notification system

---

---

# 🔍 FASE 2: CORE FEATURES

## ⚙️ BACKEND - FASE 2

### PRIORIDADE 1️⃣: Busca de Professores

#### Task 3.1: Melhorar GET /api/teachers
**Dependência**: Teachers schema completo  
**Tempo Estimado**: 3 horas  
**Descrição**: Tornar busca funcional e filtrada

**Checklist**:
- [ ] Query parameters: `subject`, `maxPrice`, `minRating`, `cursor`
- [ ] Filtrar por subject (relacionamento)
- [ ] Filtrar por preço
- [ ] Filtrar por rating mínimo
- [ ] Pagination com cursor
- [ ] Retornar com perfil completo
- [ ] Retornar com avg rating
- [ ] Retornar subjects do teacher

**Exemplo de resposta**:
```json
{
  "data": [
    {
      "id": "teacher-1",
      "name": "Jane Smith",
      "bio": "...",
      "avatar": "url",
      "hourlyRate": 50,
      "rating": 4.8,
      "reviewCount": 12,
      "subjects": [
        { "id": "s1", "name": "JavaScript" },
        { "id": "s2", "name": "React" }
      ]
    }
  ],
  "pageInfo": {
    "hasMore": true,
    "cursor": "..."
  }
}
```

---

#### Task 3.2: GET /api/subjects (Listar Assuntos)
**Tempo Estimado**: 1 hora

**Checklist**:
- [ ] Retornar todos os subjects
- [ ] Incluir count de professores por assunto
- [ ] Cache de 1 hora
- [ ] Ordenar por popularidade

---

#### Task 3.3: GET /api/teachers/:id (Detalhes)
**Tempo Estimado**: 2 horas

**Checklist**:
- [ ] Retornar teacher completo
- [ ] Incluir todas as reviews
- [ ] Incluir disponibilidades
- [ ] Incluir estatísticas

---

### PRIORIDADE 2️⃣: Agendamento de Aulas

#### Task 3.4: GET /api/availabilities
**Tempo Estimado**: 2 horas  
**Descrição**: Listar disponibilidades de um professor

**Checklist**:
- [X] Query param: `teacherId`, `startDate`, `endDate` (`YYYY-MM-DD`)
- [X] Retornar slots futuros de 60 minutos, respeitando o timezone do professor
- [X] Formatação: ISO datetime
- [X] Validar dates e limitar a busca a 90 dias
- [X] Excluir horários já reservados e ordenar cronologicamente

---

#### Task 3.5: POST /api/bookings (Agendar Aula)
**Dependência**: Middleware auth  
**Tempo Estimado**: 4 horas

**Checklist**:
- [X] Validar student autenticado
- [X] Validar teacher, subject e disponibilidade recorrente
- [X] Validar que o slot para a data não está reservado
- [X] Validar student tem plano ativo
- [X] Validar limite mensal de aulas do plano (`lessonsPerMonth`, default 4)
- [X] Criar booking de 60 minutos com proteção contra reservas concorrentes
- [X] Reservar a ocorrência por meio do booking, sem alterar a disponibilidade semanal
- [X] Retornar booking com informações de participante e assunto

**Arquivo**: `backend/src/http/routes/bookingsRoute.ts`

**Request**:
```json
{
  "teacherId": "teacher-1",
  "availabilityId": "avail-1",
  "scheduledAt": "2026-10-15T14:00:00Z"
}
```

---

#### Task 3.6: GET /api/bookings (Listar Aulas)
**Dependência**: Task 3.5  
**Tempo Estimado**: 2 horas

**Checklist**:
- [X] Proteger com auth
- [X] Retornar somente bookings do usuário (aluno ou professor)
- [X] Incluir teacher/student info e assunto
- [X] Incluir status de apresentação (upcoming, completed, cancelled)
- [X] Pagination por cursor (limit de 1 a 100)
- [X] Ordenar por data

---

#### Task 3.7: PATCH /api/bookings/:id/cancel
**Tempo Estimado**: 2 horas

**Checklist**:
- [X] Permitir cancelamento pelo aluno ou professor participante
- [X] Validar ownership
- [X] Validar se ainda não começou
- [X] Liberar ocorrência ao marcar booking como canceled; a disponibilidade semanal permanece

---

### PRIORIDADE 3️⃣: Sistema de Avaliações

#### Task 3.8: POST /api/reviews (Criar Avaliação)
**Tempo Estimado**: 3 horas

**Checklist**:
- [X] Proteger com auth
- [X] Aluno avalia professor ou professor avalia aluno
- [X] Validar: rating inteiro (1-5), comment opcional (até 2000 caracteres)
- [X] Exigir booking concluído entre autor e alvo
- [X] Impedir múltiplas reviews por booking, inclusive em requests concorrentes
- [X] Criar record no banco

**Arquivo**: `backend/src/http/routes/reviewRoute.ts`

O campo `targetUserId` identifica quem recebe a avaliação; o autor é sempre
obtido da sessão. `GET /api/reviews` é público e exige `targetUserId`, com
`limit` (1–100) e `cursor` opcionais.

**Request**:
```json
{
  "targetUserId": "user-123",
  "bookingId": "booking-1",
  "rating": 5,
  "comment": "Excellent teacher!"
}
```

---

#### Task 3.9: GET /api/reviews
**Tempo Estimado**: 2 horas

**Checklist**:
- [X] Query: `targetUserId`, `limit`, `cursor`
- [X] Retornar reviews com informações do autor
- [X] Incluir booking e assunto
- [X] Paginação por cursor
- [X] Ordenar por recência

---

#### Task 3.10: Atualizar Rating de Teachers
**Tempo Estimado**: 1 hora

**Checklist**:
- [X] Calcular média ao criar review para um professor
- [X] Persistir em `teacher_profiles.average_rating`
- [X] Usar o valor persistido no filtro `minRating` de `GET /api/teachers`

---

### PRIORIDADE 4️⃣: Planos de Assinatura

#### Task 3.11: GET /api/plans
**Tempo Estimado**: 1 hora

**Checklist**:
- [X] Retornar todos os planos ativos
- [X] Incluir: id, name, price numérico, currency, lessonsPerMonth e features
- [X] Ordenar numericamente por preço
- [X] Cache público de 24 horas

**Resposta esperada**:
```json
[
  {
    "id": "plan-1",
    "name": "Starter",
    "price": 9.99,
    "currency": "USD",
    "lessonsPerMonth": 4,
    "features": ["Video lessons", "Reviews"]
  }
]
```

---

#### Task 3.12: PUT /api/students/:id/plan (Upgrade/Downgrade)
**Tempo Estimado**: 3 horas

**Checklist**:
- [X] Proteger com auth
- [X] Validar que o usuário é o próprio aluno do path
- [X] Validar que o plano existe e está ativo
- [X] Ignorar cobrança proporcional no MVP
- [X] Atualizar o plano do profile em transação
- [X] Impedir downgrade se as aulas não canceladas deste mês excederem o novo limite (409; sem cancelar aulas automaticamente)

---

## 🎨 FRONTEND - FASE 2

### PRIORIDADE 1️⃣: Busca de Professores (Expandir)

#### Task 4.1: Melhorar TeachersPage com Filtros
**Dependência**: Backend Task 3.1  
**Tempo Estimado**: 5 horas

**Checklist**:
- [ ] Integrar com `GET /api/teachers`
- [ ] Filtro por subject (dropdown/chips)
- [ ] Filtro por preço (slider)
- [ ] Filtro por rating
- [ ] Search por nome
- [ ] Ordenar por: rating, preço, recente
- [ ] Infinite scroll/pagination
- [ ] Mostrar loading states

**Arquivo**: `src/pages/TeachersPage.tsx` (expandir)

---

#### Task 4.2: Criar TeacherDetailPage (Novo)
**Tempo Estimado**: 4 horas

**Checklist**:
- [ ] Route: `/teachers/:id`
- [ ] Mostrar perfil completo do teacher
- [ ] Avatar, nome, bio, rating, preço/hora
- [ ] Lista de subjects/especialidades
- [ ] Reviews (com paginação)
- [ ] Calendário de disponibilidades
- [ ] Botão "Book Lesson"
- [ ] Se não autenticado, redirecionar para login

**Arquivo**: `src/pages/TeacherDetailPage.tsx`

---

### PRIORIDADE 2️⃣: Agendamento de Aulas

#### Task 4.3: Criar BookingCalendar Component
**Tempo Estimado**: 4 horas

**Checklist**:
- [ ] Mostrar calendário do mês
- [ ] Destacar datas com disponibilidades
- [ ] Clicar em data mostra time slots
- [ ] Selecionar slot abre dialog de confirmação
- [ ] Validar se student tem plano ativo
- [ ] Mostrar preço da aula
- [ ] Submit agenda a aula

**Arquivo**: `src/components/BookingCalendar.tsx`

---

#### Task 4.4: Criar StudentBookingsPage (Novo)
**Tempo Estimado**: 3 horas

**Checklist**:
- [ ] Protegido (students only)
- [ ] Mostrar todas as aulas agendadas
- [ ] Dividir em: Upcoming, Completed, Cancelled
- [ ] Mostrar teacher info, data/hora, status
- [ ] Botão "Cancel" para aulas futuras
- [ ] Link para avaliar após aula

**Arquivo**: `src/pages/StudentBookingsPage.tsx`

---

#### Task 4.5: Criar TeacherBookingsPage (Novo)
**Tempo Estimado**: 3 horas

**Checklist**:
- [ ] Protegido (teachers only)
- [ ] Mostrar bookings com seus alunos
- [ ] Dividir por status
- [ ] Mostrar student info
- [ ] Botão "Cancel" se necessário
- [ ] Confirmar disponibilidade

**Arquivo**: `src/pages/TeacherBookingsPage.tsx`

---

### PRIORIDADE 3️⃣: Sistema de Avaliações

#### Task 4.6: Criar ReviewForm Component
**Tempo Estimado**: 3 horas

**Checklist**:
- [ ] Form com star rating (1-5)
- [ ] Textarea para comentário opcional
- [ ] Validação
- [ ] Submit envia para `POST /api/reviews`
- [ ] Success message
- [ ] Desabilita múltiplas reviews mesma aula

**Arquivo**: `src/components/ReviewForm.tsx`

---

#### Task 4.7: Criar ReviewsList Component
**Tempo Estimado**: 2 horas

**Checklist**:
- [ ] Mostrar reviews com stars e comentário
- [ ] Mostrar reviewer name e avatar
- [ ] Mostrar data
- [ ] Pagination/infinite scroll

**Arquivo**: `src/components/ReviewsList.tsx`

---

#### Task 4.8: Integrar Reviews em TeacherDetailPage
**Tempo Estimado**: 2 horas

**Checklist**:
- [ ] Mostrar avg rating e total reviews
- [ ] Listar reviews recentes
- [ ] Se aluno que teve aula, mostrar form para avaliar

---

### PRIORIDADE 4️⃣: Planos de Assinatura

#### Task 4.9: Criar PlansPage (Expandir)
**Tempo Estimado**: 4 horas

**Checklist**:
- [ ] Integrar com `GET /api/plans`
- [ ] Mostrar 3 planos em cards
- [ ] Incluir features list
- [ ] Destaque do plano atual (se autenticado)
- [ ] Botão "Choose" para cada plano
- [ ] Redirecionar para payment (ou mock)
- [ ] Dark mode ready

**Arquivo**: `src/pages/PlansPage.tsx` (expandir)

---

#### Task 4.10: Criar PlanUpgradeDialog
**Tempo Estimado**: 2 horas

**Checklist**:
- [ ] Modal com opção de upgrade/downgrade
- [ ] Mostrar preço mensal
- [ ] Mostrar lições/mês
- [ ] Botão confirmar
- [ ] API call para atualizar plano

**Arquivo**: `src/components/PlanUpgradeDialog.tsx`

---

---

# ✨ FASE 3: POLISH & DEPLOY

## ⚙️ BACKEND - FASE 3

### PRIORIDADE 1️⃣: Robustez

#### Task 5.1: Adicionar Validações Faltantes
**Tempo Estimado**: 3 horas

**Checklist**:
- [ ] Validar todas as inputs (email, números, strings)
- [ ] Rate limiting em auth endpoints
- [ ] Validar ownership de recursos
- [ ] Validar integridade de relacionamentos
- [ ] Usar Zod/TypeBox para schemas

---

#### Task 5.2: Adicionar Logs & Monitoring
**Tempo Estimado**: 2 horas

**Checklist**:
- [ ] Logs de auth attempts
- [ ] Logs de erros
- [ ] Logs de operações críticas
- [ ] Setup para observabilidade (opcional para MVP)

---

#### Task 5.3: Tratamento de Erros Completo
**Tempo Estimado**: 2 horas

**Checklist**:
- [ ] Erros customizados com status codes
- [ ] Mensagens de erro claras
- [ ] Não expor detalhes internos
- [ ] Consistent error format

---

### PRIORIDADE 2️⃣: Testes

#### Task 5.4: Testes de Autenticação
**Tempo Estimado**: 3 horas

**Checklist**:
- [ ] Teste sendAuthLink
- [ ] Teste authenticateFromLink
- [ ] Teste token expirado
- [ ] Teste token inválido
- [ ] Teste logout

**Arquivo**: `backend/src/http/routes/__tests__/auth.test.ts`

---

#### Task 5.5: Testes de Endpoints Principais
**Tempo Estimado**: 3 horas

**Checklist**:
- [ ] Testes GET /teachers
- [ ] Testes POST /bookings
- [ ] Testes POST /reviews
- [ ] Testes com diferentes user types

---

### PRIORIDADE 3️⃣: Otimizações

#### Task 5.6: Database Indexes
**Tempo Estimado**: 1 hora

**Checklist**:
- [ ] Index em email (users)
- [ ] Index em teacher_id, student_id (bookings)
- [ ] Index em created_at (sorting)
- [ ] Composite indexes para queries comuns

---

#### Task 5.7: Caching Strategy
**Tempo Estimado**: 2 horas

**Checklist**:
- [ ] Cache planos (24h)
- [ ] Cache subjects (24h)
- [ ] Cache ratings (atualizar on demand)
- [ ] Invalidação ao alterar dados

---

## 🎨 FRONTEND - FASE 3

### PRIORIDADE 1️⃣: UX & Polish

#### Task 6.1: Melhorar Loading States
**Tempo Estimado**: 2 horas

**Checklist**:
- [ ] Skeleton loaders em teacher cards
- [ ] Loading em forms
- [ ] Loading na busca
- [ ] Transitições suaves

---

#### Task 6.2: Error Handling Completo
**Tempo Estimado**: 2 horas

**Checklist**:
- [ ] Mostrar erro de forma clara
- [ ] Retry buttons
- [ ] Validação de formulário (client + server)
- [ ] Feedback ao usuário

---

#### Task 6.3: Responsive Design
**Tempo Estimado**: 3 horas

**Checklist**:
- [ ] Testar em mobile (iPhone SE, Android)
- [ ] Testar em tablet
- [ ] Testar em desktop
- [ ] Ajustar layouts conforme necessário
- [ ] Touch-friendly buttons

---

#### Task 6.4: Acessibilidade (a11y)
**Tempo Estimado**: 2 horas

**Checklist**:
- [ ] Alt text em imagens
- [ ] Contraste de cores (WCAG AA)
- [ ] Labels associadas aos inputs
- [ ] Navegação por teclado
- [ ] Screen reader friendly

---

### PRIORIDADE 2️⃣: Testes

#### Task 6.5: Testes de Integração
**Tempo Estimado**: 4 horas

**Checklist**:
- [ ] Fluxo completo de login
- [ ] Fluxo de busca de professores
- [ ] Fluxo de agendamento
- [ ] Fluxo de avaliação

**Arquivo**: `frontend/src/__tests__/integration.test.ts`

---

#### Task 6.6: Testes de Componentes
**Tempo Estimado**: 3 horas

**Checklist**:
- [ ] TeachersPage
- [ ] BookingCalendar
- [ ] ReviewForm
- [ ] PlansPage

---

### PRIORIDADE 3️⃣: Performance

#### Task 6.7: Otimizações
**Tempo Estimado**: 2 horas

**Checklist**:
- [ ] Image lazy loading
- [ ] Code splitting por route
- [ ] Remover unused dependencies
- [ ] Minify assets

---

#### Task 6.8: Analytics (Opcional)
**Tempo Estimado**: 1 hora

**Checklist**:
- [ ] Setup Google Analytics
- [ ] Track principais user actions
- [ ] Setup error tracking

---

### PRIORIDADE 4️⃣: Deploy Preparation

#### Task 6.9: Preparar Build Production
**Tempo Estimado**: 2 horas

**Checklist**:
- [ ] Testar build final
- [ ] Verificar variáveis de ambiente
- [ ] Verificar performance
- [ ] Documentar deploy steps

---

#### Task 6.10: Setup CI/CD
**Tempo Estimado**: 3 horas

**Checklist**:
- [ ] GitHub Actions workflow
- [ ] Auto-test on push
- [ ] Auto-deploy to staging
- [ ] Manual deploy to production

**Arquivo**: `.github/workflows/deploy.yml`

---

## 🚀 Deployment

### Task 6.11: Deploy Backend
**Tempo Estimado**: 2 horas

**Opções**:
- Railway.app (recomendado para MVP)
- Render
- Heroku

**Checklist**:
- [ ] Setup database em produção
- [ ] Migrar schema
- [ ] Variáveis de ambiente
- [ ] Setup email production
- [ ] Testar endpoints

---

### Task 6.12: Deploy Frontend
**Tempo Estimado**: 1 hora

**Opções**:
- Vercel (recomendado)
- Netlify
- Render

**Checklist**:
- [ ] Build test
- [ ] Deploy
- [ ] Verificar domains
- [ ] Teste end-to-end em produção

---

---

# 📊 RESUMO DE TAREFAS

## Por Fase

### FASE 1: Autenticação & Fundação
- **Backend**: 7 tasks (~18 horas)
- **Frontend**: 9 tasks (~20 horas)
- **Total**: ~38 horas (~1 semana)

### FASE 2: Core Features
- **Backend**: 12 tasks (~22 horas)
- **Frontend**: 10 tasks (~27 horas)
- **Total**: ~49 horas (~1.5 semanas)

### FASE 3: Polish & Deploy
- **Backend**: 7 tasks (~10 horas)
- **Frontend**: 10 tasks (~15 horas)
- **Total**: ~25 horas (~1 semana)

### **TEMPO TOTAL ESTIMADO: ~112 horas (~3 semanas)**

---

## Por Prioridade

```
ESSENCIAL (Fase 1):
├─ Autenticação completa
├─ User profiles básicos
├─ Context/Provider setup
└─ Componentes base

CRÍTICO (Fase 2):
├─ Busca de professores
├─ Agendamento de aulas
├─ Sistema de avaliações
└─ Planos de assinatura

IMPORTANTE (Fase 3):
├─ Testes
├─ Otimizações
├─ Deploy
└─ Documentação
```

---

## Por Dependências

```
1º Backend Auth        → Frontend Auth
2º Teacher/Student     → Profile Pages
   Profiles
3º Teacher Listings    → Teacher Browse
4º Availabilities +    → Booking Flow
   Bookings
5º Reviews             → Rating System
6º Plans               → Upgrade Flow
```

---

# 📝 Como Usar Este Roadmap

## Diariamente
1. Escolha 1-2 tasks de PRIORIDADE 1
2. Complete com checklist
3. Teste localmente
4. Push para branch feature
5. Merge após review

## Semanalmente
1. Review de progresso
2. Ajustar timeline se necessário
3. Comunicar blockers
4. Preparar demo

## Dicas
- ✅ Comece sempre pela Fase 1
- ✅ Complete um lado (backend ou frontend) por task
- ✅ Teste enquanto desenvolve
- ✅ Peça ajuda se bloqueado
- ✅ Documente conforme vai

---

# 🔧 Ferramentas Recomendadas

**Frontend Testing**:
- Vitest + React Testing Library
- Playwright (E2E)

**Backend Testing**:
- Bun test
- Supertest

**Monitoring**:
- Sentry
- LogRocket

**Database**:
- Drizzle Studio (já configurado)
- pgAdmin (opcional)

---

**Roadmap Criado**: October 3, 2026  
**Desenvolvido por**: GitHub Copilot  
**Status**: 🟢 Pronto para Desenvolvimento  

Boa sorte! 🚀
