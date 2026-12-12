import { ErrorHandler, Injectable } from '@angular/core';

/**
 * Handler global para capturar erros inesperados de runtime no cliente
 * sem perder o rastreamento no console.
 */
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    console.error('[GlobalErrorHandler] Erro não tratado na aplicação:', error);
  }
}
