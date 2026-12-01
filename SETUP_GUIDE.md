# 🚀 Setup e Execução - Teach Platform

## 📋 Pré-requisitos

- **Node.js**: v18+ ou **Bun** (recomendado)
- **PostgreSQL**: Rodando localmente ou em container
- **Git**: Para versionamento
- **Editor**: VS Code, WebStorm, etc.

---

## 🔧 Setup Inicial

### 1. Clone o Repositório

```bash
git clone <seu-repositorio>
cd teach-platform
```

### 2. Estrutura de Diretórios

```
teach-platform/
├── frontend/          # React + Vite + TailwindCSS
├── backend/           # Elysia + Drizzle ORM
├── IMPLEMENTATION_SUMMARY.md
├── INTEGRATION_GUIDE.md
└── docker-compose.yml # (Opcional) Para PostgreSQL
```

---

## 🐘 Configurar PostgreSQL

### Opção A: Docker Compose (Recomendado)

```bash
# Na raiz do projeto
docker-compose up -d

# Verifica status
docker-compose ps
```

**Arquivo**: `docker-compose.yml` já configurado

### Opção B: PostgreSQL Local

```bash
# macOS
brew install postgresql
brew services start postgresql

# Linux
sudo apt-get install postgresql postgresql-contrib
sudo systemctl start postgresql

# Windows - Use instalador: https://www.postgresql.org/download/windows/
```

Criar banco de dados:
```bash
createdb teach_platform
```

---

## 🏗️ Setup Backend

### 1. Instalar Dependências

```bash
cd backend
bun install
# ou npm install
```

### 2. Configurar Variáveis de Ambiente

Criar arquivo `.env`:

```env
# Database
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/teach_platform"

# URL pública da API
API_BASE_URL="http://localhost:3333"

# JWT Secret (gere uma string aleatória forte)
JWT_SECRET_KEY="seu-secret-bem-longo-e-aleatorio-aqui"

# Frontend (links de login apontam para ${FRONTEND_URL}/verify-email)
FRONTEND_URL="http://localhost:8080"

# Email
# MAIL_TRANSPORT: smtp | ethereal | memory
#   padrão: ethereal em development (URL de preview no log), memory em test, smtp em production
MAIL_TRANSPORT=ethereal
MAIL_FROM_NAME="Teach Platform"
MAIL_FROM_ADDRESS=hi@teachplatform.com
# Necessário apenas quando MAIL_TRANSPORT=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=seu-email@gmail.com
SMTP_PASS=sua-senha-app
```

### 3. Executar Migrações

```bash
# Gerar schemas (se houver mudanças)
bun run db:generate

# Executar migrações
bun run db:migrate

# Popular banco com dados de exemplo (seed)
bun run db:seed

# Abrir Drizzle Studio para ver banco graficamente
bun run db:studio
```

### 4. Iniciar Servidor

```bash
bun run dev
# Servidor rodando em: http://localhost:3333
```

**Verificar se está funcionando:**
```bash
curl http://localhost:3333/api/teachers
# Deve retornar: { data: [...], pageInfo: {...} }
```

---

## ⚛️ Setup Frontend

### 1. Instalar Dependências

```bash
cd frontend
npm install
# ou yarn install / bun install
```

### 2. Configurar Variáveis de Ambiente (Opcional)

Criar arquivo `.env.local`:

```env
VITE_API_BASE_URL=http://localhost:3333/api
```

### 3. Iniciar Servidor de Desenvolvimento

```bash
npm run dev
# Servidor rodando em: http://localhost:8080
```

### 4. Verificar Build

```bash
npm run build
# Output em: dist/
```

---

## ✅ Verificação Rápida

### Checklist de Funcionamento

- [ ] Backend rodando em `http://localhost:3333`
- [ ] Frontend rodando em `http://localhost:8080`
- [ ] PostgreSQL conectado
- [ ] `GET /api/teachers` retorna dados
- [ ] `GET /api/plans` retorna planos
- [ ] Página inicial carrega sem erros
- [ ] Navbar e Footer respondem ao clique
- [ ] Links levam às páginas corretas

### Testes Manuais

```bash
# 1. Terminal 1 - Backend
cd backend
bun run dev

# 2. Terminal 2 - Frontend
cd frontend
npm run dev

# 3. Abra browser: http://localhost:8080
```

**O que testar:**
1. ✓ Página inicial carrega
2. ✓ Clique em "Encontrar Professores" → vai para `/teachers`
3. ✓ Clique em "Criar Conta" → vai para `/signup`
4. ✓ Clique em "Planos" → vai para `/plans`
5. ✓ Responsividade: redimensionar janela → layout se adapta
6. ✓ Navbar mobile: clique no ícone de menu

---

## 🔗 Endpoints Principais

### Públicos (Sem Autenticação)

```bash
# Listar professores
GET /api/teachers?subject=javascript&maxPrice=100&cursor=null

# Listar planos
GET /api/plans

# Listar assuntos
GET /api/subjects

# Enviar link de autenticação
POST /api/send-auth-link
Body: { "email": "usuario@example.com" }

# Confirmar autenticação via link
POST /api/authenticate-from-link
Body: { "token": "..." }
```

### Protegidos (Com JWT Token)

```bash
# Header necessário em todas as requests:
Authorization: Bearer <jwt_token>

# Obter perfil do usuário
GET /api/profile

# Listar agendamentos do usuário
GET /api/bookings

# Criar novo agendamento
POST /api/bookings
Body: {
  "teacherId": "...",
  "scheduledAt": "2026-10-10T14:00:00Z"
}

# Criar avaliação
POST /api/reviews
Body: {
  "teacherId": "...",
  "rating": 5,
  "comment": "Excelente professor!"
}

# Fazer logout
POST /api/sign-out
```

---

## 📝 Variáveis de Ambiente Completas

### Backend `.env`

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/teach_platform"

# JWT
JWT_SECRET="super-secret-key-change-this-in-production"
JWT_EXPIRATION="7d"

# Email Service
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_USER="seu-email@gmail.com"
SMTP_PASS="sua-senha-app"
SMTP_FROM="noreply@teachplatform.com"

# URLs
FRONTEND_URL="http://localhost:8080"
BACKEND_URL="http://localhost:3333"

# NODE_ENV
NODE_ENV="development"
```

### Frontend `.env.local`

```env
VITE_API_BASE_URL=http://localhost:3333/api
VITE_APP_NAME=Teach Platform
```

---

## 🐛 Troubleshooting

### Erro: "Cannot connect to PostgreSQL"

```bash
# Verificar se PostgreSQL está rodando
# macOS
brew services list | grep postgresql

# Linux
sudo systemctl status postgresql

# Se não estiver, iniciar:
sudo systemctl start postgresql
```

### Erro: "Port 3333 already in use"

```bash
# Encontrar processo usando porta 3333
lsof -i :3333

# Matar processo (macOS/Linux)
kill -9 <PID>

# Windows
netstat -ano | findstr :3333
taskkill /PID <PID> /F
```

### Erro: "Port 8080 already in use"

```bash
# Mudar porta no frontend
# Editar: frontend/vite.config.ts
server: {
  port: 5173,  // nova porta
  strictPort: true,
}
```

### Erro: "Cannot find module '@/lib/utils'"

```bash
# Problema resolvido no setup
# Se persistir, executar:
cd frontend
npm run build
```

### Erro: "Email não envia"

1. Configurar credenciais SMTP corretas no `.env`
2. Para Gmail, usar [App Password](https://support.google.com/accounts/answer/185833)
3. Testar com:
   ```bash
   # Verificar logs do backend
   # Deve aparecer: "Email sent to ..."
   ```

---

## 📊 Monitoramento

### Logs do Backend

```bash
# Terminal onde rodou 'bun run dev'
# Deve mostrar:
# ✓ Server running at http://localhost:3333
# ✓ Routes registered
```

### Logs do Frontend

```bash
# Terminal onde rodou 'npm run dev'
# Deve mostrar:
# ✓ vite v6.x.x
# ✓ http://localhost:8080
```

### Drizzle Studio

```bash
cd backend
bun run db:studio
# Abre em: http://localhost:3000
# Visualizar/editar dados do banco graficamente
```

---

## 🚀 Deploy (Preparação)

### Frontend - Vercel

```bash
# 1. Build
npm run build

# 2. Deploy
# Conectar GitHub repo no Vercel
# Variáveis de ambiente:
VITE_API_BASE_URL=https://seu-backend.com/api
```

### Backend - Railway / Render

```bash
# 1. Preparar arquivo .env para produção
# 2. Conectar PostgreSQL em nuvem
# 3. Deploy
# Variáveis em produção:
DATABASE_URL=postgresql://...
JWT_SECRET=super-secret-change-this
FRONTEND_URL=https://seu-frontend.com
```

---

## 📚 Documentos Adicionais

- **[IMPLEMENTATION_SUMMARY.md](./IMPLEMENTATION_SUMMARY.md)** - Mudanças realizadas
- **[INTEGRATION_GUIDE.md](./INTEGRATION_GUIDE.md)** - Integração com APIs
- **[package.json](./frontend/package.json)** - Dependências frontend
- **[package.json](./backend/package.json)** - Dependências backend

---

## 🆘 Suporte

Se encontrar problemas:

1. ✓ Verificar se ports (3333, 8080, 5432) estão disponíveis
2. ✓ Confirmar PostgreSQL está rodando
3. ✓ Limpar cache: `rm -rf node_modules` + `npm install`
4. ✓ Verificar `.env` com credenciais corretas
5. ✓ Ver logs do terminal
6. ✓ Consultar documentações:
   - [Elysia Docs](https://elysiajs.com)
   - [React Docs](https://react.dev)
   - [TailwindCSS Docs](https://tailwindcss.com)
   - [Drizzle ORM Docs](https://orm.drizzle.team)

---

## 📅 Timeline

| Fase | Status | Notas |
|------|--------|-------|
| Setup Inicial | ✅ Completo | Repositório clonado |
| Backend | ✅ Completo | Elysia + Drizzle funcionando |
| Frontend | ✅ Completo | React + Vite compilando |
| Integração | 📝 Em progresso | Conectar APIs |
| Tests | ⏳ Próximo | Pytest + Jest |
| Deploy | ⏳ Próximo | Vercel + Railway |

---

**Status**: 🟢 Ready for Development
**Última Atualização**: October 3, 2026
**Mantido por**: GitHub Copilot

---

### 🎉 Pronto para começar!

```bash
# Resumo de comandos
cd backend && bun run dev           # Terminal 1
cd frontend && npm run dev          # Terminal 2
open http://localhost:8080          # Browser
```

