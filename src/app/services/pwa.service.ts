import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Subject } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export const TIPO_LEMBRETE_PRAZO = 'LEMBRETE_PRAZO';

export type ResultadoAtivacao = 'ok' | 'negado' | 'indisponivel' | 'erro';

/**
 * PWA: inscrição em alertas push (Web Push/VAPID) e número (badge) no ícone do app.
 * O servidor envia o push quando falta 1 dia para uma tarefa vencer.
 */
@Injectable({ providedIn: 'root' })
export class PwaService {
  private readonly API = environment.apiUrl + '/notificacoes/push';

  /** Emite quando o service worker avisa que chegou um alerta (para recarregar a lista). */
  readonly atualizarNotificacoes$ = new Subject<void>();

  constructor(private http: HttpClient, private auth: AuthService) {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
        if (event.data && event.data.type === 'atualizar-notificacoes') {
          this.atualizarNotificacoes$.next();
        }
      });
    }
  }

  get suportaPush(): boolean {
    return typeof window !== 'undefined' && 'serviceWorker' in navigator
      && 'PushManager' in window && 'Notification' in window;
  }

  get permissao(): NotificationPermission | 'unsupported' {
    return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
  }

  /** Pede permissão, cria a inscrição push e a registra no servidor. */
  async ativarAlertas(): Promise<ResultadoAtivacao> {
    if (!this.suportaPush) {
      return 'indisponivel';
    }
    try {
      const permissao = await Notification.requestPermission();
      if (permissao !== 'granted') {
        return 'negado';
      }
      return (await this.inscrever()) ? 'ok' : 'indisponivel';
    } catch (e) {
      console.error('Falha ao ativar os alertas', e);
      return 'erro';
    }
  }

  /** Reaproveita a permissão já concedida e garante a inscrição no servidor (sem perguntar nada). */
  async sincronizarInscricao(): Promise<void> {
    if (!this.suportaPush || Notification.permission !== 'granted') {
      return;
    }
    try {
      await this.inscrever();
    } catch (e) {
      console.warn('Não foi possível sincronizar a inscrição de alertas', e);
    }
  }

  /** Remove a inscrição deste aparelho (usado no logout). */
  async desativarAlertas(): Promise<void> {
    if (!this.suportaPush) {
      return;
    }
    try {
      const registro = await this.obterRegistro();
      const inscricao = registro ? await registro.pushManager.getSubscription() : null;
      if (inscricao) {
        const endpoint = inscricao.endpoint;
        await this.http.post(this.API + '/unsubscribe', { endpoint }, { headers: this.headers() }).toPromise();
        await inscricao.unsubscribe();
      }
    } catch (e) {
      console.warn('Não foi possível remover a inscrição de alertas', e);
    }
  }

  enviarTeste() {
    return this.http.post<{ enabled: boolean; enviados: number }>(this.API + '/test', {}, { headers: this.headers() });
  }

  /** Atualiza o número vermelho no ícone do app instalado (quando o aparelho suporta). */
  atualizarBadge(quantidade: number): void {
    const nav: any = typeof navigator !== 'undefined' ? navigator : null;
    if (!nav) {
      return;
    }
    try {
      if (quantidade > 0 && typeof nav.setAppBadge === 'function') {
        Promise.resolve(nav.setAppBadge(quantidade)).catch(() => {});
      } else if (typeof nav.clearAppBadge === 'function') {
        Promise.resolve(nav.clearAppBadge()).catch(() => {});
      }
    } catch (e) {
      // Sem suporte a Badging API: ignora.
    }
  }

  /** Fecha da bandeja os alertas de lembrete que já foram lidos/dispensados. */
  async fecharNotificacoesObsoletas(tagsAtivas: string[]): Promise<void> {
    try {
      const registro = await this.obterRegistro();
      if (!registro) {
        return;
      }
      const abertas = await registro.getNotifications();
      abertas
        .filter(n => n.tag && n.tag.indexOf('lembrete-') === 0 && tagsAtivas.indexOf(n.tag) === -1)
        .forEach(n => n.close());
    } catch (e) {
      // Sem suporte: ignora.
    }
  }

  private async inscrever(): Promise<boolean> {
    const registro = await this.obterRegistro();
    if (!registro) {
      return false;
    }
    const config = await this.http
      .get<{ enabled: boolean; publicKey: string }>(this.API + '/public-key', { headers: this.headers() })
      .toPromise();
    if (!config || !config.enabled || !config.publicKey) {
      return false;
    }
    const chave = this.base64UrlParaUint8Array(config.publicKey);
    let inscricao = await registro.pushManager.getSubscription();
    if (!inscricao) {
      inscricao = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
    }
    const json: any = inscricao.toJSON();
    await this.http.post(this.API + '/subscribe', {
      endpoint: json.endpoint,
      keys: { p256dh: json.keys && json.keys.p256dh, auth: json.keys && json.keys.auth }
    }, { headers: this.headers() }).toPromise();
    return true;
  }

  /** Registro do service worker; espera até 5s (ele só existe no build de produção). */
  private async obterRegistro(): Promise<ServiceWorkerRegistration | null> {
    if (!('serviceWorker' in navigator)) {
      return null;
    }
    const existente = await navigator.serviceWorker.getRegistration();
    if (!existente) {
      return null; // service worker só é registrado no build de produção
    }
    if (existente.active) {
      return existente;
    }
    const espera = new Promise<null>(resolve => setTimeout(() => resolve(null), 5000));
    return Promise.race([navigator.serviceWorker.ready, espera]);
  }

  private headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: 'Bearer ' + (this.auth.getUserToken() || '') });
  }

  private base64UrlParaUint8Array(base64Url: string): Uint8Array {
    const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
    const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
    const bruto = atob(base64);
    const saida = new Uint8Array(bruto.length);
    for (let i = 0; i < bruto.length; i++) {
      saida[i] = bruto.charCodeAt(i);
    }
    return saida;
  }
}
