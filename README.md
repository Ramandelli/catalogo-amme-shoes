# Catálogo AMME Shoes

Catálogo público de tênis da **AMME Shoes** — o visitante escolhe a numeração (34 a 47) e vê as fotos dos modelos disponíveis. Site no ar em [catalogoamme.netlify.app](https://catalogoamme.netlify.app/).

## Como funciona

- Galeria por numeração (34–47), com as fotos hospedadas em um **bucket privado** do Supabase Storage (`tenis`).
- As imagens são publicadas por uma **função de servidor** (`getCatalogImages`): o navegador nunca acessa o bucket diretamente. O servidor valida a numeração (entre 34 e 47), lista apenas os arquivos de imagem do catálogo e emite **links temporários de 30 minutos** — nenhum metadado privado sai do servidor.
- Sincronização automática das fotos do **Google Drive** para o Storage por meio de um GitHub Actions (todo dia às 03:00 UTC), com trava de segurança contra remoções em massa.

## Stack

- **React 19** + **TanStack Start** (SSR) + **TanStack Router**
- **Vite** + **TypeScript**
- **Tailwind CSS v4** + componentes **shadcn/ui**
- **TanStack Query** (cache da galeria)
- **Supabase** (Storage e chaves lado servidor)
- **Vitest** (testes), ESLint e Prettier
- Deploy no **Netlify** (`netlify.toml`, preset Nitro, Node 22)

## Estrutura do repositório

```
├── src/
│   ├── routes/            # Rotas (página única do catálogo)
│   ├── components/ui/     # Componentes shadcn/ui
│   ├── lib/               # Fronteira de publicação do catálogo
│   │   ├── catalog.functions.ts  # Função de servidor (valida a numeração)
│   │   ├── catalog.server.ts     # Listagem + links temporários (service role)
│   │   └── catalog.ts            # Chamada usada pela página
│   └── integrations/supabase/    # Client do navegador e client de servidor
├── scripts/sync-drive.ts  # Sincroniza fotos do Drive para o Storage
├── sql/001_schema.sql     # Schema do banco (tabela modelos, RLS)
├── supabase/migrations/   # Migrações do projeto
├── .github/workflows/     # Sync diário do catálogo
└── netlify.toml           # Configuração de deploy
```

## Desenvolvimento

Pré-requisitos: Node.js 20+ e npm.

```sh
git clone <url-deste-repositorio>
cd catalogo-amme-shoes
cp .env.example .env    # preencha com as suas credenciais (ver abaixo)
npm install
npm run dev
```

Outros comandos:

```sh
npm test         # testes (Vitest)
npm run lint     # análise de código
npm run format   # formatação (Prettier)
npm run build    # geração do build de produção
```

Banco de dados: execute `sql/001_schema.sql` no SQL Editor do Supabase e crie o **bucket privado** `tenis` em Storage.

## Credenciais

**Gere as suas próprias credenciais** — este repositório não contém nenhuma chave.

1. Crie um projeto em [supabase.com](https://supabase.com) (ou use um projeto existente).
2. Em **Project Settings → API**, copie:
   - `VITE_SUPABASE_URL` e `SUPABASE_URL` → *Project URL*
   - `VITE_SUPABASE_PUBLISHABLE_KEY` → *Publishable key* (segura para uso no navegador)
   - `SUPABASE_SERVICE_ROLE_KEY` → *Secret key* — **uso exclusivo do servidor** (variáveis de ambiente do Netlify e do GitHub Actions). **Nunca** use o prefixo `VITE_` nela e nunca a coloque no código.
3. Crie o bucket privado `tenis` e rode `sql/001_schema.sql`.
4. Para a sincronização com o Google Drive, crie uma chave de API no [Google Cloud Console](https://console.cloud.google.com) (API Google Drive habilitada) e cadastre os secrets no GitHub Actions do seu repositório:
   - `GOOGLE_DRIVE_API_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`

O arquivo `.env` está bloqueado pelo `.gitignore` — nunca versione credenciais reais.
