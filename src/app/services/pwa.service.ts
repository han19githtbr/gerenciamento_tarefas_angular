import { Injectable } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { BehaviorSubject, Subject } from 'rxjs';
import { environment } from '../../environments/environment';
import { SKIP_LOADING } from '../interceptors/loading-context';
import { SKIP_ERROR_TOAST } from '../interceptors/error-context';

/**
 * Estado dos alertas no celular:
 *  - nao-suportado: navegador sem Service Worker/Push (ex.: iOS fora do PWA instalado)
 *  - indisponivel : back-end sem chaves VAPID configuradas
 *  - bloqueado    : usuario negou a permissao nas configuracoes do navegador
 *  - inativo      : ainda nao ativou (mostra o botao "Ativar alertas")
 *  - ativo        : permissao concedida e aparelho inscrito
 */
export type EstadoPush = 'nao-suportado' | 'indisponivel' | 'bloqueado' | 'inativo' | 'ativo';

@Injectable({ providedIn: 'root' })
export class PwaService {
  private readonly PUSH_API = environment.apiUrl + '/notificacoes/push';
  private deferredPrompt: any = null;
  private iniciado = false;

  readonly podeInstalar$ = new BehaviorSubject<boolean>(false);
  readonly estadoPush$ = new BehaviorSubject<EstadoPush>(this.estadoInicial());
  /** Emite quando o service worker avisa que chegou um push (o dashboard recarrega as notificações). */
  readonly pushRecebido$ = new Subject<void>();

  constructor(private http: HttpClient) {}

  /** Registra o service worker e ouve o evento de instalação. Chamado uma vez no bootstrap. */
  init(): void {
    if (this.iniciado || typeof window === 'undefined') { return; }
    this.iniciado = true;

    window.addEventListener('beforeinstallprompt', (e: Event) => {
      e.preventDefault();
      this.deferredPrompt = e;
      this.podeInstalar$.next(true);
    });
    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.podeInstalar$.next(false);
    });

    if (!('serviceWorker' in navigator)) { return; }

    navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
      if (event.data && event.data.type === 'PUSH_RECEIVED') {
        this.pushRecebido$.next();
      }
    });

    // Só registra em produção: em `ng serve` o SW atrapalharia o live reload.
    if (environment.production) {
      const registrar = () => navigator.serviceWorker.register('/sw.js').catch(err =>
        console.error('[PWA] Falha ao registrar o service worker:', err));
      // O Angular pode iniciar depois do evento 'load': nesse caso registra na hora
      if (document.readyState === 'complete') { registrar(); }
      else { window.addEventListener('load', registrar); }
    }
  }

  /** Dispara o prompt nativo de instalação (Android/Chrome). */
  async instalar(): Promise<void> {
    if (!this.deferredPrompt) { return; }
    this.deferredPrompt.prompt();
    try { await this.deferredPrompt.userChoice; } catch { /* ignora */ }
    this.deferredPrompt = null;
    this.podeInstalar$.next(false);
  }

  get suportaPush(): boolean {
    return typeof window !== 'undefined'
      && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  }

  /**
   * Chamado ao abrir o dashboard: se o usuário já concedeu permissão, garante que ESTE aparelho
   * esteja inscrito no servidor com o usuário atual (cobre troca de conta e inscrição expirada).
   */
  async sincronizar(): Promise<void> {
    if (!this.suportaPush) { this.estadoPush$.next('nao-suportado'); return; }
    if (Notification.permission === 'denied') { this.estadoPush$.next('bloqueado'); return; }
    if (Notification.permission === 'granted') { await this.inscrever(false); return; }
    this.estadoPush$.next('inativo');
  }

  /** Acionado por clique do usuário: pede permissão e inscreve o aparelho. */
  async ativarPush(): Promise<boolean> {
    if (!this.suportaPush) { this.estadoPush$.next('nao-suportado'); return false; }
    const permissao = await Notification.requestPermission();
    if (permissao !== 'granted') {
      this.estadoPush$.next(permissao === 'denied' ? 'bloqueado' : 'inativo');
      return false;
    }
    return this.inscrever(true);
  }

  /** Pede ao servidor um push de teste para os aparelhos deste usuário e explica o resultado. */
  async testarPush(): Promise<{ ok: boolean; mensagem: string }> {
    try {
      const r: any = await this.http.post(this.PUSH_API + '/test', {},
        { context: this.silencioso() }).toPromise();
      switch (r && r.resultado) {
        case 'ENVIADO':
          return { ok: true, mensagem: 'Notificação de teste enviada. Ela deve chegar em instantes; '
            + 'no Android, o ícone do app mostra um ponto enquanto a notificação não for dispensada.' };
        case 'SEM_DISPOSITIVO':
          return { ok: false, mensagem: 'Este aparelho ainda não está inscrito. Toque em "Ativar alertas" e permita as notificações.' };
        case 'DESATIVADO':
          return { ok: false, mensagem: 'Alertas indisponíveis: o servidor está sem as chaves de Web Push (VAPID) configuradas.' };
        default:
          return { ok: false, mensagem: 'Resposta inesperada do servidor ao testar os alertas.' };
      }
    } catch {
      return { ok: false, mensagem: 'Não foi possível contatar o servidor para testar os alertas.' };
    }
  }

  /** Logout: remove o aparelho do usuário atual no servidor (chamar ANTES de apagar o token). */
  async desativarNesteAparelho(): Promise<void> {
    this.atualizarBadge(0);
    if (!this.suportaPush) { return; }
    try {
      const reg = await this.registro();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await this.http.post(this.PUSH_API + '/unsubscribe', { endpoint: sub.endpoint },
          { context: this.silencioso() }).toPromise();
      }
    } catch { /* best effort */ }
  }

  /** Número vermelho no ícone do app instalado (Badging API). */
  atualizarBadge(qtd: number): void {
    const nav: any = navigator;
    try {
      if (qtd > 0 && nav.setAppBadge) { nav.setAppBadge(qtd).catch(() => undefined); }
      else if (qtd <= 0 && nav.clearAppBadge) { nav.clearAppBadge().catch(() => undefined); }
    } catch { /* Badging API indisponível */ }
  }

  private async inscrever(exibirErro: boolean): Promise<boolean> {
    try {
      const cfg: any = await this.http.get(this.PUSH_API + '/public-key',
        { context: this.silencioso() }).toPromise();
      if (!cfg || !cfg.enabled || !cfg.publicKey) {
        this.estadoPush$.next('indisponivel');
        return false;
      }

      const reg = await this.registro();
      if (!reg) { this.estadoPush$.next('nao-suportado'); return false; }

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: this.base64UrlParaUint8(cfg.publicKey)
        });
      }

      const json: any = sub.toJSON();
      await this.http.post(this.PUSH_API + '/subscribe',
        { endpoint: json.endpoint, keys: json.keys }, { context: this.silencioso() }).toPromise();

      this.estadoPush$.next('ativo');
      return true;
    } catch (err) {
      if (exibirErro) { console.error('[PWA] Falha ao ativar alertas:', err); }
      this.estadoPush$.next(Notification.permission === 'granted' ? 'inativo' : this.estadoPush$.value);
      return false;
    }
  }

  /** Registro do SW; se ainda não foi registrado (ex.: 1ª visita), registra agora. */
  private async registro(): Promise<ServiceWorkerRegistration | null> {
    if (!('serviceWorker' in navigator)) { return null; }
    let reg = await navigator.serviceWorker.getRegistration('/');
    if (!reg) {
      try { reg = await navigator.serviceWorker.register('/sw.js'); } catch { return null; }
    }
    // push só funciona com o SW ativo
    return navigator.serviceWorker.ready;
  }

  private silencioso(): HttpContext {
    return new HttpContext().set(SKIP_LOADING, true).set(SKIP_ERROR_TOAST, true);
  }

  private estadoInicial(): EstadoPush {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)
        || !('PushManager' in window) || !('Notification' in window)) {
      return 'nao-suportado';
    }
    return Notification.permission === 'denied' ? 'bloqueado' : 'inativo';
  }

  private base64UrlParaUint8(base64Url: string): Uint8Array {
    const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
    const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
    const raw = atob(base64);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) { out[i] = raw.charCodeAt(i); }
    return out;
  }
}
