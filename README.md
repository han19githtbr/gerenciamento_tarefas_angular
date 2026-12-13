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

## Configuração de ambientes e API

| Arquivo | Uso | `apiUrl` |
|---|---|---|
| `src/environments/environment.ts` | Desenvolvimento local (`ng serve`) | `http://localhost:8090` |
| `src/environments/environment.prod.ts` | Build de produção (substitui `environment.ts` via `fileReplacements` no `angular.json`) | `https://desafio-backend-java-7gy7.onrender.com` |

- O `apiUrl` de produção deve ser a URL pública do **API Gateway** (`ms-gateway`) exibida no painel do Render, incluindo qualquer sufixo que o Render tenha acrescentado ao nome do serviço. O front nunca deve chamar os microserviços diretamente.
- Se o gateway for recriado ou trocado no Render, atualize `apiUrl` em `environment.prod.ts` e faça novo deploy do front.
- Ao subir o back-end localmente com Docker Compose, o gateway fica em `http://localhost:8080`: ajuste o `apiUrl` de `environment.ts` para essa URL (ou defina `PORT=8090` no `ms-gateway`).
- O `departamento.service.ts` registra no console `API URL em produção` e `Controller URL`, o que permite conferir rapidamente para qual servidor o front está apontando.

## PWA e alertas de prazo (Android)

O app é um **PWA instalável**: `src/manifest.webmanifest` (nome, cores e ícones em `src/assets/icons/`), `src/sw.js` (service worker) e o registro em `src/main.ts` (somente no build de produção).

- **Instalar no Android:** abra o site no Chrome e use *Instalar app* (ou *Adicionar à tela inicial*). Se você já tinha um atalho criado antes desta versão, remova-o e instale de novo: sem manifesto e service worker o Chrome só cria um atalho comum, não um app.
- **Offline:** o shell da aplicação fica em cache; as chamadas à API nunca são cacheadas.
- **Alertas de prazo:** no dashboard do usuário, toque em **Ativar alertas** e permita as notificações. Quando falta 1 dia para uma tarefa vencer, o servidor envia um push com o texto redigido pela IA; o botão **Enviar teste** valida o aparelho. No logout a inscrição do aparelho é removida.
- **Número no ícone:** o app chama a Badging API (`navigator.setAppBadge`) com a quantidade de lembretes não lidos (`LEMBRETE_PRAZO`), tanto ao receber o push (no service worker) quanto ao abrir o dashboard. No Android, quem decide como exibir o contador é o launcher do aparelho: muitos mostram o número de notificações ativas do app (cada lembrete é uma notificação própria, que fica na bandeja até ser aberta), outros mostram apenas um ponto.
- **Requisitos:** HTTPS, notificações permitidas e as chaves VAPID configuradas no `ms-notificacao` (veja o README do back-end).
- **Importante:** o `sw.js` e o manifesto são servidos sem cache agressivo (`vercel.json` e `netlify.toml`). Para publicar uma nova versão do cache, altere `VERSION` em `src/sw.js`.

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
