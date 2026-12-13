import { Component, OnDestroy } from '@angular/core';
import { Router, NavigationStart } from '@angular/router';
import { Subscription } from 'rxjs';
import { LoadingService } from './services/loading.service';
import { PwaService } from './services/pwa.service';

@Component({
  selector: 'app-root',
  template: `
    <div *ngIf="loading.loading$ | async" class="loading-overlay">
      <div class="spinner"></div>
      <p>Carregando...</p>
    </div>
    <router-outlet></router-outlet>
    <!-- PWA: convite de instalação em qualquer tela (some depois de instalar ou dispensar) -->
    <div *ngIf="(pwa.podeInstalar$ | async) && !conviteDispensado" class="pwa-install-banner" role="dialog">
      <span>📲 Instale o TaskFlow no seu celular</span>
      <button type="button" class="pwa-install-btn" (click)="pwa.instalar()">Instalar</button>
      <button type="button" class="pwa-install-close" aria-label="Fechar" (click)="conviteDispensado = true">✕</button>
    </div>
  `,
  styles: [`
    .pwa-install-banner {
      position: fixed; left: 12px; right: 12px; bottom: calc(12px + env(safe-area-inset-bottom, 0px));
      z-index: 9999; display: flex; align-items: center; gap: 10px;
      padding: 10px 12px; border-radius: 12px; color: #e8eef2;
      background: #11151d; border: 1px solid rgba(0,180,216,.5); box-shadow: 0 6px 24px rgba(0,0,0,.4);
      font-size: .9rem;
    }
    .pwa-install-banner span { flex: 1; }
    .pwa-install-btn { border: 0; border-radius: 999px; padding: 8px 14px; font-weight: 700;
      background: #6366f1; color: #04222b; cursor: pointer; }
    .pwa-install-close { border: 0; background: transparent; color: #e8eef2; font-size: 1rem; cursor: pointer; }
  `]
})
export class AppComponent implements OnDestroy {
  private routerSub: Subscription;
  conviteDispensado = false;

  constructor(public loading: LoadingService, router: Router, public pwa: PwaService) {
    pwa.init();
    // Garante que o overlay nunca fique "preso" cobrindo a página ao trocar
    // de rota, independentemente de alguma requisição pendente ter ou não
    // liberado o contador corretamente.
    this.routerSub = router.events.subscribe(event => {
      if (event instanceof NavigationStart) {
        this.loading.reset();
      }
    });
  }

  ngOnDestroy(): void {
    this.routerSub.unsubscribe();
  }
}
