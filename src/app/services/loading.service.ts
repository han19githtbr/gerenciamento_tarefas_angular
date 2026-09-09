import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

// Tempo máximo que o overlay pode ficar visível. Funciona como uma rede de
// segurança: se por qualquer motivo (requisição perdida, corrida entre
// chamadas simultâneas etc.) o contador não zerar sozinho, o overlay é
// escondido automaticamente em vez de cobrir a página indefinidamente.
const MAX_LOADING_MS = 12000;

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private count = 0;
  private safetyTimer: ReturnType<typeof setTimeout> | null = null;
  private loadingSubject = new BehaviorSubject<boolean>(false);

  loading$ = this.loadingSubject.asObservable();

  show(): void {
    this.count++;
    this.loadingSubject.next(true);
    this.armSafetyTimer();
  }

  hide(): void {
    if (this.count > 0) {
      this.count--;
    }
    if (this.count === 0) {
      this.loadingSubject.next(false);
      this.clearSafetyTimer();
    }
  }

  /** Força o overlay a fechar imediatamente (ex.: ao trocar de rota). */
  reset(): void {
    this.count = 0;
    this.loadingSubject.next(false);
    this.clearSafetyTimer();
  }

  private armSafetyTimer(): void {
    this.clearSafetyTimer();
    this.safetyTimer = setTimeout(() => this.reset(), MAX_LOADING_MS);
  }

  private clearSafetyTimer(): void {
    if (this.safetyTimer) {
      clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }
  }
}
