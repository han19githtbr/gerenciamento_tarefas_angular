# Projeto

This project was generated with [Angular CLI](https://github.com/angular/angular-cli) version 13.1.3.

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The app will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

## Running unit tests

Run `ng test` to execute the unit tests via [Karma](https://karma-runner.github.io), or run headless in CI:

```bash
NODE_OPTIONS=--openssl-legacy-provider npx ng test --watch=false --browsers=ChromeHeadless
```

## Melhorias de Engenharia e Padrões de Mercado Implementados

- **Tratamento Global de Erros (`ErrorInterceptor` + `GlobalErrorHandler`):**
  - `src/app/interceptors/error.interceptor.ts`: intercepta erros HTTP `401` (limpa token e redireciona para o login), `403`, `429` (rate limit nos endpoints de IA), `5xx` e falhas de rede (`status === 0`), exibindo toasts amigáveis com `ngx-toastr`.
  - `src/app/interceptors/error-context.ts` (`SKIP_ERROR_TOAST`): `HttpContextToken` usado em requisições de polling em segundo plano (`AdminService`) para suprimir toasts em falhas transitórias.
  - `src/app/config/global-error.handler.ts`: captura erros inesperados de runtime no cliente via `ErrorHandler`.
- **RxJS Reativo sem Memory Leak:**
  - `AdminDashboardComponent` (`interval(30000)`) e `UsuarioDashboardComponent` (`timer(30000, 30000)`) utilizam `takeUntil(this.destroy$)` no `ngOnDestroy` para encerrar assinaturas de polling automaticamente.
- **Performance de Renderização (`trackBy`):**
  - Adicionado `trackById` nos `*ngFor` de listas de tarefas e notificações nos dashboards de Admin e Usuário.
- **Validação Customizada de Formulários:**
  - `src/app/shared/validators/custom-validators.ts` (`naoApenasEspacosValidator`): impede preenchimento de campos obrigatórios apenas com espaços em branco no formulário reativo de `AdicionarTarefaComponent`.
- **Acessibilidade (a11y / ARIA):**
  - Atributos `aria-label`, `aria-current="page"`, `aria-hidden="true"` em ícones decorativos e `aria-live="polite"` nas áreas de notificações e feedback de IA.
- **Qualidade de Código, Build & CI:**
  - `.prettierrc` configurado para padronização de estilo.
  - `.browserslistrc` ajustado (`not safari 18.5-18.6`, `not ios_saf 18.5-18.7`) para evitar erro de versão em range no `esbuild` durante o build de produção do Angular 13.
  - `.github/workflows/ci.yml`: pipeline GitHub Actions executando `npm ci --legacy-peer-deps`, build de produção (`npm run build` com `NODE_OPTIONS=--openssl-legacy-provider`) e testes unitários em `ChromeHeadless`.
  - Testes unitários (`src/app/interceptors/error.interceptor.spec.ts`, `src/app/services/ia.service.spec.ts`, `src/app/shared/validators/custom-validators.spec.ts`).

## Design System e Redesign de UI/UX

Identidade visual única, definida em `src/styles.css` por tokens (CSS variables), com tema escuro (padrão) e claro (`[data-theme="light"]`, alternado pelo `ThemeService`).

- **Tokens:** superfícies (`--bg-*`), texto (`--text-primary/secondary/muted`, contraste AA), marca (`--primary`, `--brand-gradient` índigo → violeta), semânticas (`--success`, `--amber`, `--danger`, `--info`), forma/sombra (`--radius-*`, `--shadow-*`) e interação (`--focus-ring`, `--ease`). Novos estilos devem usar tokens em vez de cores fixas.
- **Tipografia:** DM Sans (UI) e Space Mono (números), carregadas em `index.html` com `preconnect`.
- **Ícones:** padronizados em Font Awesome 5 (`<i class="fas fa-..." aria-hidden="true">`). Emojis foram removidos dos templates e a folha do Font Awesome 4.7 foi retirada.
- **Acessibilidade:** `:focus-visible` global, `prefers-reduced-motion`, alvos de toque maiores em dispositivos touch e classe utilitária `.sr-only`.
- **Material / Toastr / CDK:** diálogos, selects, snackbar (centralizada), toasts e drag & drop temados via tokens.

### Principais correções de UI

- Sidebar do painel admin deixou de ser ocultada por regra global (`.sidebar { display: none !important }`).
- Texto padrão, diálogos e inputs tinham cinza escuro sobre fundo escuro; agora usam os tokens de texto.
- Tarefas **vencidas** passaram a ter estilo visual (borda, selo e aviso) no painel do colaborador e no admin (`badge-vencida`).
- Painel do colaborador e logins alinhados à paleta única (antes ciano/coral).

### Novidades no painel admin

- Visão Geral com painel **Próximos prazos** (até 5 tarefas não concluídas, ordenadas por prazo; atrasadas em destaque).
- No mobile (≤ 768px), a navegação vira uma **barra inferior** fixa.

### Mobile (≤ 768px)

- Tabelas viram **cartões empilhados** (cada `<td data-label="...">` mostra o rótulo ao lado do valor), sem rolagem lateral nem títulos quebrados em várias linhas. Para usar em uma nova tabela basta adicionar `class="table-stack"` e `data-label` nas células.
- Navegação do painel admin em **barra inferior** fixa.
- Diálogos ocupam a largura da tela sem estourar, e o campo de data respeita a largura do formulário.

### Barra superior no celular

- No portal do colaborador, a barra superior cabe em **uma linha** em qualquer largura (testado em 360, 390 e 412 px): as ações (instalar app, alertas, sair) viram **botões só com ícone** (com `aria-label`/`title`), o e-mail vira só o avatar e o botão de tema nunca sai da tela. Em ≤ 400 px o título fica só "TaskFlow".
- Para reutilizar: coloque o texto de cada botão dentro de `<span class="btn-label">`; ele é ocultado automaticamente em telas pequenas.

### Contraste de botões e textos (WCAG AA)

- **Botão "Sign in with Google"** (portal do colaborador e admin) segue as diretrizes de marca do Google, com tokens `--google-*` para os temas escuro e claro. Antes ele ficava preto com texto quase invisível no tema claro.
- Botões preenchidos com cor de destaque usam o token `--on-accent` (texto escuro sobre cores claras no tema escuro, branco sobre cores escuras no tema claro).
- Removidos dois vazamentos de estilo: um bloco `:root` no componente `dashboard` que redefinia toda a paleta com valores do tema escuro, e uma regra global do tema claro que forçava `color: ... !important` em todo `span`, `a` e `button`. Status e selos agora usam os tokens semânticos (`--success`, `--amber`, `--danger`, `--primary-text`).
- A auditoria automática (headless) não encontra mais textos abaixo de 3:1 nas telas de login, painel admin e portal do colaborador em ambos os temas.

### Diálogos e formulários

- Campos, rótulos, selects e botões de **todos** os diálogos (tarefa, pessoa, departamento, finalizar) usam os tokens do tema. Antes, o cartão branco do Bootstrap herdava texto claro e os valores salvos ficavam quase invisíveis. Estilos compartilhados em `components/_dialog-form.scss` e na seção "DIÁLOGOS" de `styles.css`.
- A descrição da tarefa agora é um `textarea` (comporta o texto gerado pela IA).

### IA na tarefa (descrição e prazo)

- **Descrição:** o botão vira **"Aprimorar com IA"** quando já há texto (envia `descricaoAtual`) e "Gerar com IA" quando está vazio. O resultado vem em 3 linhas (Objetivo / Escopo / Entrega).
- **Prazo:** estimado em **dias úteis** (a data nunca cai em fim de semana). O retorno mostra dias úteis, complexidade, esforço em horas e **confiança** (baixa quando a descrição é vaga — o front envia a descrição exatamente como está, sem usar o título no lugar dela).
- O feedback é estruturado (chips + justificativa) e há botão **Desfazer** para reverter o preenchimento da IA.
- Back-end: veja a seção de IA do README do `gerenciamento-tarefas-back-end`.

### Notificações do app (PWA)

- Botão **Testar alerta** no portal do colaborador (aparece com os alertas ativos): chama `POST /notificacoes/push/test` e explica o resultado. O push de teste sempre é exibido, mesmo com o app aberto.
- A barra superior mostra o estado quando os alertas estão **bloqueados** (liberar nas configurações do navegador) ou **indisponíveis** (servidor sem chaves VAPID).
- No Android, o ícone do app instalado mostra um **ponto** (a Badging API numérica não é suportada lá); o número aparece em desktop e iOS.
- Para funcionar: app **instalado** pelo Chrome ("Instalar app"), permissão de notificações concedida e `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` definidas no `ms-notificacao`.

### Pendências conhecidas

- Revisão visual do tema claro na home, no login admin e no painel do colaborador, do diálogo de finalizar tarefa e das abas Pessoas/Departamentos/Mensagens.

## Configuração de ambientes e API

| Arquivo | Uso | `apiUrl` |
|---|---|---|
| `src/environments/environment.ts` | Desenvolvimento local (`ng serve`) | `http://localhost:8090` |
| `src/environments/environment.prod.ts` | Build de produção (substitui `environment.ts` via `fileReplacements` no `angular.json`) | `https://desafio-backend-java-7gy7.onrender.com` |

- O `apiUrl` de produção deve ser a URL pública do **API Gateway** (`ms-gateway`) exibida no painel do Render, incluindo qualquer sufixo que o Render tenha acrescentado ao nome do serviço. O front nunca deve chamar os microserviços diretamente.
- Se o gateway for recriado ou trocado no Render, atualize `apiUrl` em `environment.prod.ts` e faça novo deploy do front.
- Ao subir o back-end localmente com Docker Compose, o gateway fica em `http://localhost:8080`: ajuste o `apiUrl` de `environment.ts` para essa URL (ou defina `PORT=8090` no `ms-gateway`).
- O `departamento.service.ts` registra no console `API URL em produção` e `Controller URL`, o que permite conferir rapidamente para qual servidor o front está apontando.

## Deploy (Vercel)

O deploy contínuo é configurado em `vercel.json`: `buildCommand` = `npm run build:dev` (`ng build --configuration=production --optimization=false`), saída em `dist/gerenciamento-tarefas-angular` e *rewrite* de todas as rotas para `index.html` (SPA). O branch padrão do repositório é `master`.

## Deploy (Netlify)

O arquivo `netlify.toml` define o build do Netlify: `npm ci --legacy-peer-deps && npm run build` (as versões do Angular CLI e do Angular core exigem `--legacy-peer-deps`), Node 18, `NODE_OPTIONS=--openssl-legacy-provider` (necessário para o Angular 13 com Node 17+), publicação em `dist/gerenciamento-tarefas-angular` e *redirect* de todas as rotas para `index.html` (SPA). As configurações do arquivo têm prioridade sobre as da interface do Netlify.

## Solução de problemas (erros no console do navegador)

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Várias requisições a `/departamentos`, `/tarefas/*`, `/pessoas/*`, `/notificacoes/*` ou `/admin/*` retornam `500` com corpo `{timestamp, path, status, error, requestId}` | O gateway do back-end não consegue encaminhar a chamada (por exemplo, `apiUrl` apontando para um serviço do Render sem as variáveis `MS_*_URL`, ou microserviço fora do ar) | Conferir o `apiUrl` em `environment.prod.ts` e o ambiente do gateway; ver a seção de solução de problemas do README do back-end |
| Primeira chamada demora cerca de um minuto | Serviços do Render Free hibernam após inatividade | Aguardar e recarregar |
| `Uncaught ReferenceError: GmailAcrobatFteCoachmark is not defined` / `showOneChild is not defined` | Erros de extensões do navegador (Gmail/Acrobat), não da aplicação | Ignorar ou testar em janela anônima |

## Running end-to-end tests

Run `ng e2e` to execute the end-to-end tests via a platform of your choice. To use this command, you need to first add a package that implements end-to-end testing capabilities.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.io/cli) page.


## Para builds de produção:

ng build --configuration production

ou: npx ng build --configuration production

ou: npx ng build --configuration=production --optimization=false

## Deploy to vercel

npm install -g vercel

ou npm i -g vercel


# Criar arquivo vercel.json na raiz

{
  "buildCommand": "npm run build",
  "outputDirectory": "dist/gerenciamento-tarefas-angular",
  "devCommand": "ng serve",
  "installCommand": "npm install",
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}


vercel login

vercel

vercel --prod --force


# Para sempre abrir o terminal como Administrador:


Ctrl + Shift + P


"terminal.integrated.profiles.windows": {
  "PowerShell": {
    "source": "PowerShell",
    "icon": "terminal-powershell",
    "args": ["-NoExit"]
  }
},
"terminal.integrated.defaultProfile.windows": "PowerShell"


# Isso vai mostrar a pasta onde o nvm instalou as versões do Node

nvm root


# rode

notepad ~/.bashrc


# No bloco de notas que abrir, adicione esta linha no final:

export PATH="$PATH:/c/Users/w540 1/AppData/Local/nvm/v16.20.2"


# Salve o arquivo, volte ao Git Bash e rode:

source ~/.bashrc
node --version



# Para o seguinte erro:

ng serve
Node.js version v16.20.2 detected.
The Angular CLI requires a minimum Node.js version of v18.19.

Please update your Node.js version or visit https://nodejs.org/ for additional instructions.


# Usar a alternativa


Ah, temos um conflito! O Angular CLI global que está instalado é o v16, e ele exige no mínimo Node 18. Mas o projeto usa Angular 13, que precisa do Node 16.
O problema é que o ng que está sendo chamado é o CLI global (v16) e não o do projeto (v13).
A solução é chamar o ng direto do projeto, sem usar o global:

npx ng serve

[![My Skills](https://skillicons.dev/icons?i=angular)](https://skillicons.dev)

## PWA e alertas de vencimento (Android)

O app é um **PWA instalável** e recebe **alertas push** quando falta 1 dia para uma tarefa vencer (texto gerado por IA no back-end), inclusive com o app fechado.

### Arquivos

| Arquivo | Função |
|---|---|
| `src/manifest.webmanifest` | Nome, cores, `start_url` (`/usuario/dashboard`), `display: standalone` e ícones |
| `src/assets/icons/` | Ícones `any` (192/512), `maskable` (512), `apple-touch-icon` e `badge-96` (monocromático, usado na barra de status) |
| `src/sw.js` | Service worker: cache offline básico, `push`, `notificationclick` e contador do ícone (Badging API) |
| `src/app/services/pwa.service.ts` | Registro do SW, prompt de instalação, inscrição push no back-end e `atualizarBadge()` |
| `src/index.html` | `<link rel="manifest">`, `theme-color`, `apple-touch-icon` |
| `angular.json` | `manifest.webmanifest` e `sw.js` entram em `assets` (saem na raiz do build) |
| `vercel.json` / `netlify.toml` | `sw.js` sem cache (`no-cache`) e MIME correto do manifest |

### Como funciona

1. `AppComponent` chama `PwaService.init()`; em **produção** o SW é registrado em `/sw.js` (em `ng serve` ele não é registrado, para não atrapalhar o live reload).
2. No portal do colaborador (`/usuario/dashboard`) aparecem os botões **📲 Instalar app** (quando o Chrome permite instalar) e **🔔 Ativar alertas** (enquanto a permissão ainda não foi concedida).
3. Ao ativar, o app busca a chave VAPID (`GET /notificacoes/push/public-key`), cria a inscrição no navegador e envia ao back-end (`POST /notificacoes/push/subscribe`). A cada abertura do dashboard a inscrição é sincronizada com o usuário logado.
4. Quando o back-end envia um push, o `sw.js`:
   - atualiza o número do ícone com o total de não lidas (`navigator.setAppBadge`);
   - mostra a notificação (uma por lembrete, com `tag` única) se o app **não** estiver visível; se estiver aberto, apenas avisa o dashboard, que recarrega a lista;
   - ao tocar na notificação, abre/foca o app em `/usuario/dashboard`.
5. O dashboard mantém o contador do ícone sincronizado com as notificações pendentes (inclusive ao dispensar ou responder uma) e o **logout** remove o aparelho do usuário no servidor e zera o contador.

### Instalar e ativar no Android

1. Abra o site no **Chrome** (HTTPS) e faça login em `/usuario/login`.
2. Toque em **📲 Instalar app** (ou menu ⋮ → *Instalar app*).
3. Abra o app instalado, toque em **🔔 Ativar alertas** e permita as notificações.

> **Número no ícone:** o app só informa o contador; quem decide como exibir é o launcher do Android (ponto ou número). Como cada lembrete também fica como notificação separada, launchers que contam notificações ativas mostram o total. No iOS o push só funciona com o PWA adicionado à tela de início.

### Requisitos do back-end

Os endpoints `/notificacoes/push/*` e as chaves `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` no `ms-notificacao` (veja o README do back-end). Sem as chaves, o front detecta `enabled: false` e simplesmente não ativa o push.

### Testar localmente

```bash
# o SW só é registrado em produção; o PWA exige HTTPS ou localhost
NODE_OPTIONS=--openssl-legacy-provider npm run build:dev
npx http-server dist/gerenciamento-tarefas-angular -p 4300 -c-1 --proxy http://localhost:4300?
```

O build de produção usa `environment.prod.ts` (API no Render): a origem `http://localhost:4300` precisa estar em `CORS_ALLOWED_ORIGINS` do gateway, ou aponte `apiUrl` para um back-end local.

No Chrome (desktop): DevTools → **Application** → *Manifest* (instalabilidade), *Service Workers* (status e botão *Push* para simular) e *Storage → Clear site data* para recomeçar do zero.

### Solução de problemas (PWA)

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Não aparece "Instalar app" | Não está em HTTPS, já está instalado, ou o SW/manifest não carregou | DevTools → Application → Manifest; conferir se `/sw.js` e `/manifest.webmanifest` respondem `200` (não `index.html`) |
| Mudei o `sw.js` e o celular continua com a versão antiga | Cache do SW anterior | Alterar `VERSION` em `src/sw.js`, publicar e reabrir o app (o SW novo assume com `skipWaiting`) |
| "Ativar alertas" não aparece | Permissão já concedida/negada, ou navegador sem Push | Se estiver bloqueado, liberar nas configurações do site (Chrome → Configurações do site → Notificações) |
| Permissão concedida, mas não chega push | Back-end sem chaves VAPID ou aparelho não inscrito | `GET /notificacoes/push/public-key` deve retornar `enabled: true`; tocar em "Ativar alertas" de novo |
| Chega notificação, mas sem número no ícone | Launcher não exibe contador (só ponto) | Limitação do Android/launcher, não do app |
