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
  `
})
export class AppComponent implements OnDestroy {
  private routerSub: Subscription;

  constructor(public loading: LoadingService, router: Router, pwa: PwaService) {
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
