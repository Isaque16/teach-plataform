# Guia de Integração Frontend-Backend

## 🎯 Objetivo

Conectar as páginas do frontend com os endpoints reais do backend ElysiaJS.

---

## 📡 Configuração Base

### Cliente HTTP - Eden (Elysia)

O projeto já tem `@elysia/eden` instalado. Use para type-safe API calls:

```typescript
import { treaty } from '@elysia/eden'
import type { App } from '~/eden/index' // Importar type do servidor

const client = treaty('http://localhost:3333/api')
```

### Arquivo de Configuração Recomendado

O cliente está implementado em `frontend/src/eden/client.ts`. Ele usa `VITE_API_BASE_URL` (padrão `http://localhost:3333/api`), importa o tipo `App` do backend e envia cookies com `credentials: 'include'`. O token de sessão retornado pela API é mantido somente em memória para o header `Authorization`; não use `localStorage` ou `sessionStorage`.

Para chamadas com credenciais entre origens, o backend habilita CORS apenas para a origem configurada em `FRONTEND_URL` e permite credenciais. Em produção, configure `FRONTEND_URL` para a origem exata do frontend, sirva a API por HTTPS e mantenha frontend e API no mesmo site para que o cookie `SameSite=Lax` possa restaurar a sessão.

---

## 📄 Integrações por Página

### 1. **HomePage** - Dados Dinâmicos

#### Seção "Statistics"

Fetch de dados agregados (pode criar endpoint customizado ou usar dados estáticos):

```typescript
// src/features/home/sections/statics/index.tsx
import { useQuery } from '@tanstack/react-query'
import { api } from '~/eden/client'

export default function Statistics() {
  const { data } = useQuery({
    queryKey: ['statistics'],
    queryFn: async () => {
      // Opção 1: Criar endpoint customizado
      const res = await fetch('http://localhost:3333/api/statistics')
      return res.json()
    },
    // Fallback com dados estáticos
    initialData: {
      countries: '150+',
      teachers: '500+',
      students: '10k+',
    },
  })

  // Renderizar com dados
}
```

---

### 2. **TeachersPage** - Integração Completa

**Status**: 📝 Necessário implementar

```typescript
// src/pages/TeachersPage.tsx
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { api } from "~/eden/client"

export default function TeachersPage() {
  const [subject, setSubject] = useState<string>("")
  const [maxPrice, setMaxPrice] = useState<number>()
  const [minRating, setMinRating] = useState<number>()

  const { data, isLoading, error } = useQuery({
    queryKey: ["teachers", subject, maxPrice, minRating],
    queryFn: async () => {
      const response = await api.teachers.get({
        query: {
          subject: subject || undefined,
          maxPrice: maxPrice,
          minRating: minRating,
          limit: 10,
          cursor: undefined,
        }
      })
      return response.data
    }
  })

  if (isLoading) return <div>Carregando professores...</div>
  if (error) return <div>Erro ao carregar professores</div>

  return (
    <div>
      {/* Filtros */}
      <select value={subject} onChange={(e) => setSubject(e.target.value)}>
        <option value="">Todos os assuntos</option>
        {/* Populate com subjects do banco */}
      </select>

      {/* Grid de Professores */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {data?.data?.map((teacher) => (
          <TeacherCard key={teacher.id} teacher={teacher} />
        ))}
      </div>
    </div>
  )
}
```

**Endpoint Backend Usado**:

- `GET /api/teachers?subject=javascript&maxPrice=100&minRating=4&limit=10&cursor=...`
- Cursor usa o `meta.nextCursor` da resposta; a resposta inclui rating, contagem de reviews e subjects.
- `GET /api/subjects` retorna subjects com contagem de professores, ordenados por popularidade e com cache HTTP de 1 hora.
- `GET /api/teachers/:id` retorna perfil completo, reviews, disponibilidades e estatísticas.

---

### 3. **SignUpPage** - Autenticação

**Status**: ✅ Implementada com solicitação de link por email e escolha de perfil

```typescript
// src/pages/SignUpPage.tsx
import { useMutation } from "@tanstack/react-query"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { api } from "~/eden/client"

export default function SignUpPage() {
  const [email, setEmail] = useState("")
  const [accountType, setAccountType] = useState("")
  const navigate = useNavigate()

  const { mutate: sendAuthLink, isPending } = useMutation({
    mutationFn: async (email: string) => {
      const response = await api["send-auth-link"].post({
        email,
      })
      return response.data
    },
    onSuccess: () => {
      // Mostrar mensagem de sucesso
      alert("Link de autenticação enviado para seu email!")
      // Redirecionar ou limpar formulário
    },
    onError: (error) => {
      console.error("Erro ao enviar link:", error)
    }
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    sendAuthLink(email)
  }

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="seu@email.com"
        required
      />
      <select
        value={accountType}
        onChange={(e) => setAccountType(e.target.value)}
        required
      >
        <option value="">Selecione tipo de conta</option>
        <option value="student">Aluno</option>
        <option value="teacher">Professor</option>
      </select>
      <button type="submit" disabled={isPending}>
        {isPending ? "Enviando..." : "Criar Conta"}
      </button>
    </form>
  )
}
```

**Endpoints Utilizados**:

- `POST /api/send-auth-link` - Enviar link de autenticação
- `POST /api/authenticate-from-link` - Confirmar autenticação via link no email

---

### 4. **LoginPage** - Autenticação Existente

**Status**: ✅ Implementada com autenticação por link de email

```typescript
// src/pages/LoginPage.tsx
import { useMutation } from "@tanstack/react-query"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { api } from "~/eden/client"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const navigate = useNavigate()

  const { mutate: sendAuthLink, isPending } = useMutation({
    mutationFn: async (email: string) => {
      const response = await api["send-auth-link"].post({ email })
      return response.data
    },
    onSuccess: () => {
      alert("Link de login enviado para seu email!")
      // Redirecionar para página de verificação
      navigate("/verify-email", { state: { email } })
    }
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    sendAuthLink(email)
  }

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="seu@email.com"
        required
      />
      <button type="submit" disabled={isPending}>
        {isPending ? "Enviando..." : "Entrar"}
      </button>
    </form>
  )
}
```

---

### 5. **PlansPage** - Listagem de Planos

**Status**: 📝 Necessário criar página

```typescript
// src/pages/PlansPage.tsx
import { useQuery } from "@tanstack/react-query"
import { api } from "~/eden/client"

export default function PlansPage() {
  const { data: plans, isLoading } = useQuery({
    queryKey: ["plans"],
    queryFn: async () => {
      const response = await api.plans.get()
      return response.data
    }
  })

  if (isLoading) return <div>Carregando planos...</div>

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {plans?.map((plan) => (
        <div key={plan.id} className="border rounded-lg p-6">
          <h3 className="text-2xl font-bold mb-4">{plan.name}</h3>
          <p className="text-xl mb-6">R$ {plan.price}/mês</p>
          <p className="text-gray-600 mb-6">{plan.description}</p>
          <button className="w-full py-2 px-4 bg-orange-strong text-white rounded">
            Escolher Plano
          </button>
        </div>
      ))}
    </div>
  )
}
```

**Endpoint Backend Usado**:

- `GET /api/plans`

---

### 6. **Páginas de Perfil** (Implementadas)

`frontend/src/pages/ProfilePage.tsx` protege `/profile` e direciona o usuário autenticado para a interface de aluno ou professor conforme o papel da conta.

- Alunos editam nome, bio, avatar, país e timezone; escolhem ou alteram o plano, consultam aulas e avaliações recebidas.
- Professores editam perfil, valor por hora e matérias; gerenciam disponibilidades semanais e consultam estatísticas, aulas e avaliações.
- As alterações usam os endpoints Eden tipados em `frontend/src/eden/profileService.ts`.
- Criar, editar ou excluir disponibilidades exige sessão de professor e valida a propriedade do perfil.

`ProtectedRoute` aguarda a restauração da sessão, redireciona usuários não autenticados para o login preservando o destino e pode restringir papéis. `LoadingSpinner`, `ErrorMessage`, `SuccessMessage` e `ToastProvider` são os componentes reutilizáveis para estados de carregamento e feedback.

**Endpoints utilizados**:

- `GET /api/profile`, `POST /api/profile`, `PUT /api/profile`
- `GET /api/plans`, `PUT /api/students/:id/plan`
- `GET /api/subjects`, `GET /api/bookings`, `GET /api/reviews`
- `POST /api/teachers`, `PUT /api/teachers`, `GET /api/teachers/:id`
- `POST /api/availabilities`, `PUT /api/availabilities/:id`, `DELETE /api/availabilities/:id`

---

## 🔐 Autenticação & Tokens JWT

### Fluxo de Autenticação

1. **Usuário clica em "Criar Conta"** ou **"Entrar"**
2. **Frontend envia email** para `POST /api/send-auth-link`
3. **Backend envia email** com link contendo token
4. **Usuário clica no link** (no email)
5. **Link leva para** `/verify-email?token=XXX`
6. **Frontend chama** `POST /api/authenticate-from-link` com `{ "token": "XXX" }`
7. **Backend retorna o JWT** e define também um cookie de sessão `HttpOnly`
8. **Frontend mantém o JWT em memória** para chamadas autenticadas nesta sessão
9. **`GET /api/me` restaura a sessão** pelo cookie após recarregar a página; chamadas enviam também `Authorization: Bearer <token>` quando o token está disponível
10. **Novas contas seguem para `/profile`** para completar o perfil; logins respeitam a rota protegida solicitada quando aplicável.

### Contexto de Auth

`frontend/src/features/auth/AuthContext.tsx` expõe `AuthProvider` e `useAuth`, consulta `/api/me` ao iniciar, mantém o usuário autenticado em memória e chama `/api/sign-out` no logout. O cookie `HttpOnly` é usado para restaurar a sessão; o JWT não é persistido em armazenamento acessível ao JavaScript.

---

## 🛣️ Rotas Protegidas

```typescript
// src/app/router/routes.tsx
import { RouteObject } from "react-router-dom"
import HomePage from "~/pages/HomePage.tsx"
import TeachersPage from "~/pages/TeachersPage.tsx"
import SignUpPage from "~/pages/SignUpPage.tsx"
import UserProfilePage from "~/pages/UserProfilePage.tsx"
import { ProtectedRoute } from "~/app/router/ProtectedRoute"

export const routes: RouteObject[] = [
  { path: "/", element: <HomePage /> },
  { path: "/teachers", element: <TeachersPage /> },
  { path: "/signup", element: <SignUpPage /> },
  { path: "/plans", element: <PlansPage /> },
  { path: "/login", element: <LoginPage /> },

  // Rotas Protegidas
  {
    path: "/profile",
    element: <ProtectedRoute><UserProfilePage /></ProtectedRoute>
  },
  {
    path: "/bookings",
    element: <ProtectedRoute><BookingsPage /></ProtectedRoute>
  }
]
```

```typescript
// src/app/router/ProtectedRoute.tsx
import { ReactNode } from "react"
import { Navigate } from "react-router-dom"
import { useAuth } from "~/contexts/AuthContext"

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) return <div>Carregando...</div>

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return children
}
```

---

## 🧪 Testing com Postman/Insomnia

### Endpoints para Testar

```bash
# 1. Enviar link de autenticação
POST http://localhost:3333/api/send-auth-link
Content-Type: application/json
{
  "email": "usuario@example.com"
}

# 2. Listar professores
GET http://localhost:3333/api/teachers?subject=javascript&maxPrice=100

# 3. Listar planos
GET http://localhost:3333/api/plans
# Retorna planos ativos em ordem de preço; cache público por 24 horas.

# 3a. Alterar o plano do aluno (somente o próprio aluno)
PUT http://localhost:3333/api/students/{studentUserId}/plan
Authorization: ******
Content-Type: application/json
{
  "planId": "..."
}
# Downgrade é recusado com 409 se as aulas já reservadas neste mês
# excederem o limite do novo plano.

# 4. Obter perfil (com token no header)
GET http://localhost:3333/api/profile
Authorization: Bearer <seu_token_jwt>

# 5. Consultar horários disponíveis (datas YYYY-MM-DD; teacherId vem de /teachers)
GET http://localhost:3333/api/availabilities?teacherId=...&startDate=2026-10-10&endDate=2026-10-17

# 6. Criar agendamento de 60 minutos (availabilityId vem do slot retornado)
POST http://localhost:3333/api/bookings
Authorization: Bearer <seu_token_jwt>
Content-Type: application/json
{
  "teacherId": "...",
  "availabilityId": "...",
  "subjectId": "...",
  "scheduledAt": "2026-10-10T14:00:00Z"
}

# 7. Listar aulas do usuário (páginas seguintes usam nextCursor)
GET http://localhost:3333/api/bookings?limit=20
Authorization: ******

# 8. Cancelar uma aula futura (somente aluno/professor participante)
PATCH http://localhost:3333/api/bookings/{id}/cancel
Authorization: ******

# 9. Avaliar o outro participante após a conclusão da aula
POST http://localhost:3333/api/reviews
Authorization: ******
Content-Type: application/json
{
  "targetUserId": "...",
  "bookingId": "...",
  "rating": 5,
  "comment": "Ótima aula"
}

# 10. Listar avaliações recebidas (páginas seguintes usam nextCursor)
GET http://localhost:3333/api/reviews?targetUserId=...&limit=20
```

---

## ✅ Checklist de Implementação

- [x] Configurar `eden/client.ts` com type safety e credenciais
- [x] Implementar `AuthContext` e `useAuth`
- [ ] Conectar `TeachersPage` com `GET /api/teachers`
- [x] Conectar `SignUpPage` com `POST /api/send-auth-link`
- [x] Implementar página `/verify-email` para confirmar link
- [ ] Criar `PlansPage` com `GET /api/plans`
- [x] Criar `LoginPage` com fluxo de autenticação
- [x] Criar páginas de perfil protegidas por autenticação e tipo de conta
- [ ] Implementar sistema de reviews
- [x] Proteger rotas e apresentar feedback reutilizável de carregamento, erros e sucesso
- [ ] Adicionar interceptor global para erros 401/403

---

## 📚 Recursos Adicionais

- [Documentação Elysia](https://elysiajs.com/)
- [Documentação React Query](https://tanstack.com/query/latest)
- [Documentação React Router](https://reactrouter.com/)
- [Drizzle ORM Docs](https://orm.drizzle.team/)

---

**Última Atualização**: October 3, 2026
**Desenvolvido por**: GitHub Copilot
