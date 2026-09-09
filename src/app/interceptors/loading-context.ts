import { HttpContextToken } from '@angular/common/http';

/**
 * Quando true, a requisição NÃO aciona o overlay global de carregamento
 * (tela escurecida + spinner). Use para atualizações silenciosas em segundo
 * plano (polling) ou para ações que já têm seu próprio feedback visual
 * (ex.: spinner no botão), evitando que o overlay cubra a página.
 *
 * Uso: this.http.get(url, { context: new HttpContext().set(SKIP_LOADING, true) })
 */
export const SKIP_LOADING = new HttpContextToken<boolean>(() => false);
