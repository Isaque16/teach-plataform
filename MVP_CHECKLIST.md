# ✅ MVP Development Checklist - Quick Reference

## 🎯 Current Status: PHASE 1 - Authentication & Foundation

---

## FASE 1: AUTENTICAÇÃO & FUNDAÇÃO

**Tempo**: ~1-2 semanas | **Status**: 🟡 Em andamento

### BACKEND TASKS - FASE 1

#### Prioridade 1️⃣: Autenticação Email-Link

- [x] Task 1.1: Email Auth Flow (4h)
  - [x] Validar email
  - [x] Gerar JWT único
  - [x] Criar link com token
  - [x] Enviar email
  - [x] Rate limiting

- [x] Task 1.2: Email Verification (3h)
  - [x] Validar token JWT
  - [x] Buscar ou criar usuário
  - [x] Definir tipo (student/teacher)
  - [x] Retornar JWT de sessão
  - [x] Cookie seguro

- [x] Task 1.3: Auth Middleware (2h)
  - [x] Extrair token de header
  - [x] Validar JWT
  - [x] Adicionar user ao context
  - [x] Rejeitar se inválido

#### Prioridade 2️⃣: User Profiles

- [x] Task 1.4: GET /api/profile (2h)
  - [x] Retornar user autenticado
  - [x] Incluir relacionamentos
  - [x] Incluir plano

- [x] Task 1.5: Student Profile Creation (3h)
  - [x] POST/PUT /api/profile
  - [x] Validar dados
  - [x] Criar/atualizar profile
  - [x] Selecionar plano

- [x] Task 1.6: Teacher Profile Creation (4h)
  - [x] POST/PUT /api/teachers
  - [x] Validar subjects
  - [x] Validar hourlyRate
  - [x] Criar relacionamentos

#### Prioridade 3️⃣: Testes

- [x] Task 1.7: Testar Auth Flow (2h)
  - [x] Registrar usuário
  - [x] Receber link
  - [x] Clicar link
  - [x] Obter JWT
  - [x] Usar em endpoints

**SUBTOTAL BACKEND FASE 1**: ~20 horas

---

### FRONTEND TASKS - FASE 1

#### Prioridade 1️⃣: Autenticação Completa

- [x] Task 2.1: Setup API Client (2h)
  - [x] Criar client.ts
  - [x] Configurar tipos
  - [x] Adicionar interceptor JWT em memória e envio de cookies

- [x] Task 2.2: AuthContext (3h)
  - [x] Criar context
  - [x] Provider component
  - [x] useAuth hook
  - [x] Restaurar sessão pelo cookie HttpOnly sem persistir token em localStorage

- [x] Task 2.3: LoginPage (4h)
  - [x] Form com email
  - [x] Loading state
  - [x] Submit para API
  - [x] Redirecionar para verificação

- [x] Task 2.4: SignUpPage Upgrade (4h)
  - [x] Adicionar accountType
  - [x] Radio buttons (Student/Teacher)
  - [x] Mesma flow de verificação

- [x] Task 2.5: VerifyEmailPage (2h)
  - [x] Extrair token de URL
  - [x] Auto-submit
  - [x] Guardar token em memória e usar cookie HttpOnly
  - [x] Redirecionar após autenticação

#### Prioridade 2️⃣: Profile Pages

- [x] Task 2.6: StudentProfilePage (5h)
  - [x] Form: name, bio, avatar, country e timezone
  - [x] Selecionar e atualizar plano
  - [x] Mostrar bookings
  - [x] Mostrar avaliações recebidas

- [x] Task 2.7: TeacherProfilePage (6h)
  - [x] Form: name, bio, avatar, hourly rate, country e timezone
  - [x] Seleção de subjects
  - [x] Criar, editar e remover disponibilidades semanais
  - [x] Estatísticas, bookings e avaliações

#### Prioridade 3️⃣: Componentes

- [x] Task 2.8: ProtectedRoute Component (1h)
  - [x] Verificar autenticação e aguardar restauração da sessão
  - [x] Verificar tipo de usuário autorizado
  - [x] Preservar rota de destino no login e redirecionar após autenticação

- [x] Task 2.9: UI Components (2h)
  - [x] LoadingSpinner acessível
  - [x] ErrorMessage e SuccessMessage reutilizáveis
  - [x] Toast system com dismiss automático/manual

**SUBTOTAL FRONTEND FASE 1**: ~29 horas

---

**TOTAL FASE 1**: ~49 horas (~1-2 semanas)

---

## FASE 2: CORE FEATURES

**Tempo**: ~2-3 semanas | **Status**: 🟡 Em andamento

### BACKEND TASKS - FASE 2

#### Prioridade 1️⃣: Busca de Professores

- [x] Task 3.1: GET /api/teachers Filtrada (3h)
  - [x] Query: subject, maxPrice, minRating
  - [x] Pagination com cursor
  - [x] Retornar com rating e quantidade de avaliações
  - [x] Retornar subjects

- [x] Task 3.2: GET /api/subjects (1h)
  - [x] Listar todos
  - [x] Count de professores
  - [x] Cache 1h

- [x] Task 3.3: GET /api/teachers/:id (2h)
  - [x] Perfil completo
  - [x] Todas as reviews
  - [x] Disponibilidades

#### Prioridade 2️⃣: Agendamento

- [x] Task 3.4: GET /api/availabilities (2h)
  - [x] Time slots disponíveis de 60 minutos, respeitando o timezone do professor
  - [x] Validar dates e limitar o período consultado a 90 dias
  - [x] Excluir horários passados e já reservados; ordenar cronologicamente

- [x] Task 3.5: POST /api/bookings (4h)
  - [x] Validar aluno autenticado e professor/disponibilidade/assunto
  - [x] Validar plano ativo e limite mensal de aulas
  - [x] Criar booking com bloqueio contra reservas concorrentes
  - [x] Reservar o horário por data sem consumir a disponibilidade semanal recorrente

- [x] Task 3.6: GET /api/bookings (2h)
  - [x] Listar bookings do usuário autenticado com paginação por cursor
  - [x] Retornar status de apresentação: upcoming/completed/cancelled
  - [x] Incluir informações do aluno, professor e assunto

- [x] Task 3.7: PATCH /api/bookings/:id/cancel (2h)
  - [x] Permitir cancelamento ao aluno ou professor participante
  - [x] Validar ownership e impedir cancelamento após o início
  - [x] Liberar o horário para a data ao mudar o booking para canceled

#### Prioridade 3️⃣: Reviews

- [x] Task 3.8: POST /api/reviews (3h)
  - [x] Aluno avalia professor ou professor avalia aluno (rating 1–5, comentário opcional)
  - [x] Exigir booking concluído entre o autor e o alvo
  - [x] Impedir múltiplas reviews por booking

- [x] Task 3.9: GET /api/reviews (2h)
  - [x] Listar por `targetUserId`, com informações do autor e da aula
  - [x] Paginação por cursor e ordenação por recência

- [x] Task 3.10: Atualizar Rating (1h)
  - [x] Recalcular a média ao receber review de professor
  - [x] Persistir em `teacher_profiles.average_rating` para os filtros de busca

#### Prioridade 4️⃣: Planos

- [x] Task 3.11: GET /api/plans (1h)
  - [x] Retornar planos ativos com preço numérico, moeda, aulas/mês e benefícios
  - [x] Ordenar por preço
  - [x] Cache público de 24h

- [x] Task 3.12: PUT /api/students/:id/plan (3h)
  - [x] Exigir aluno autenticado e validar ownership
  - [x] Validar plano ativo e perfil do aluno
  - [x] Atualizar o plano atomicamente
  - [x] Recusar downgrade que fique abaixo das aulas já reservadas no mês
  - [x] Ignorar cobrança proporcional no MVP

**SUBTOTAL BACKEND FASE 2**: ~28 horas

---

### FRONTEND TASKS - FASE 2

#### Prioridade 1️⃣: Busca

- [x] Task 4.1: TeachersPage com Filtros (5h)
  - [x] Integrar com API
  - [x] Dropdown subject
  - [x] Slider preço
  - [x] Filtro rating
  - [x] Ordenar por rating/preço
  - [x] Infinite scroll

- [x] Task 4.2: TeacherDetailPage (4h)
  - [x] Route /teachers/:id
  - [x] Perfil completo
  - [x] Reviews com pagination
  - [x] Calendário
  - [x] Botão "Book Lesson"

#### Prioridade 2️⃣: Agendamento

- [ ] Task 4.3: BookingCalendar Component (4h)
  - [ ] Mostrar calendário
  - [ ] Destacar datas com slots
  - [ ] Clicar abre time slots
  - [ ] Dialog de confirmação
  - [ ] Mostrar preço

- [ ] Task 4.4: StudentBookingsPage (3h)
  - [ ] Protegido (students only)
  - [ ] Upcoming/Completed/Cancelled
  - [ ] Botão Cancel
  - [ ] Link para avaliar

- [ ] Task 4.5: TeacherBookingsPage (3h)
  - [ ] Protegido (teachers only)
  - [ ] Com alunos
  - [ ] Status
  - [ ] Confirmar disponibilidade

#### Prioridade 3️⃣: Reviews

- [ ] Task 4.6: ReviewForm Component (3h)
  - [ ] Star rating 1-5
  - [ ] Textarea comentário
  - [ ] Submit para API
  - [ ] Validação

- [ ] Task 4.7: ReviewsList Component (2h)
  - [ ] Mostrar reviews
  - [ ] Reviewer info
  - [ ] Data
  - [ ] Pagination

- [ ] Task 4.8: Integrar em TeacherDetail (2h)
  - [ ] Mostrar avg rating
  - [ ] Listar reviews
  - [ ] Form para avaliar

#### Prioridade 4️⃣: Planos

- [ ] Task 4.9: PlansPage Upgrade (4h)
  - [ ] Integrar com API
  - [ ] 3 cards de planos
  - [ ] Features list
  - [ ] Destaque plano atual
  - [ ] Botão "Choose"

- [ ] Task 4.10: PlanUpgradeDialog (2h)
  - [ ] Modal
  - [ ] Mostrar preço
  - [ ] Lições/mês
  - [ ] Botão confirmar

**SUBTOTAL FRONTEND FASE 2**: ~32 horas

---

**TOTAL FASE 2**: ~60 horas (~2-3 semanas)

---

## FASE 3: POLISH & DEPLOY

**Tempo**: ~1 semana | **Status**: 🔴 Não iniciado

### BACKEND TASKS - FASE 3

- [ ] Task 5.1: Validações & Rate Limiting (3h)
- [ ] Task 5.2: Logs & Monitoring (2h)
- [ ] Task 5.3: Error Handling (2h)
- [ ] Task 5.4: Testes Auth (3h)
- [ ] Task 5.5: Testes Endpoints (3h)
- [ ] Task 5.6: Database Indexes (1h)
- [ ] Task 5.7: Caching Strategy (2h)

**SUBTOTAL BACKEND FASE 3**: ~16 horas

---

### FRONTEND TASKS - FASE 3

- [ ] Task 6.1: Loading States (2h)
- [ ] Task 6.2: Error Handling (2h)
- [ ] Task 6.3: Responsive Design (3h)
- [ ] Task 6.4: Acessibilidade (2h)
- [ ] Task 6.5: Integration Tests (4h)
- [ ] Task 6.6: Component Tests (3h)
- [ ] Task 6.7: Performance (2h)
- [ ] Task 6.8: Analytics (1h)
- [ ] Task 6.9: Build Production (2h)
- [ ] Task 6.10: CI/CD Setup (3h)
- [ ] Task 6.11: Backend Deploy (2h)
- [ ] Task 6.12: Frontend Deploy (1h)

**SUBTOTAL FRONTEND FASE 3**: ~27 horas

---

**TOTAL FASE 3**: ~43 horas (~1 semana)

---

## 📊 TIMELINE COMPLETO

```
Semana 1:  FASE 1 - Backend Auth + Frontend Auth
Semana 2:  FASE 1 - Profiles + Components
Semana 3:  FASE 2 - Teachers Search + Bookings
Semana 4:  FASE 2 - Reviews + Plans
Semana 5:  FASE 2 - Testing e Bugs
Semana 6:  FASE 3 - Polish + Deploy

TOTAL: ~6 semanas (~150 horas)
```

---

## 🚀 Como Usar

### Diariamente

1. Abra este arquivo
2. Escolha 1-2 tasks de PRIORIDADE 1
3. Marque com [x]
4. Trabalhe na task
5. Teste localmente
6. Commit & Push
7. Marque como completo

### Semanalmente

1. Review do progresso
2. Identifique blockers
3. Ajuste timeline
4. Plan da semana seguinte

### Dicas

- ✅ Faça commit depois de cada task
- ✅ Teste enquanto desenvolve
- ✅ Documente conforme vai
- ✅ Peça help se bloqueado
- ✅ Comemore pequenas vitórias 🎉

---

## 📞 Ajuda & Recursos

**Quando bloqueado**:

1. Consulte MVP_ROADMAP.md (versão detalhada)
2. Releia o task description
3. Verifique INTEGRATION_GUIDE.md
4. Rode exemplos de teste

**Dependências entre tasks**:

- Backend Task X → Frontend Task Y
- Marque "Block" se depender de outra

**Comunicar Progresso**:

- Frontend: X/XX tasks concluído
- Backend: Y/YY tasks concluído
- Total: Z% da fase

---

## 🎯 MVP Success Criteria

Para que o MVP seja considerado **COMPLETO**:

- [ ] ✅ Usuários podem registrar (email link)
- [ ] ✅ Usuários podem fazer login
- [ ] ✅ Alunos completam perfil
- [ ] ✅ Professores completam perfil
- [ ] ✅ Alunos encontram professores (com filtros)
- [ ] ✅ Alunos veem planos
- [ ] ✅ Alunos agendamem aulas
- [ ] ✅ Sistema de avaliações funciona
- [ ] ✅ Professores veem suas aulas
- [ ] ✅ Tudo testado e funcionando
- [ ] ✅ Deploy em produção

---

**Documento Criado**: October 3, 2026  
**Versão**: 1.0  
**Status**: 🟢 Pronto para Uso

Boa sorte com o desenvolvimento! 🚀
