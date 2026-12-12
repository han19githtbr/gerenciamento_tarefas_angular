import { Injectable } from '@angular/core';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest
} from '@angular/common/http';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';
import { SKIP_ERROR_TOAST } from './error-context';

@Injectable()
export class ErrorInterceptor implements HttpInterceptor {
  constructor(
    private authService: AuthService,
    private router: Router,
    private toastr: ToastrService
  ) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    return next.handle(req).pipe(
      catchError((error: HttpErrorResponse) => {
        const skipToast = req.context.get(SKIP_ERROR_TOAST);

        if (error.status === 401) {
          this.tratarNaoAutorizado(skipToast);
        } else if (!skipToast) {
          this.exibirMensagemErro(error);
        }

        return throwError(() => error);
      })
    );
  }

  private tratarNaoAutorizado(skipToast: boolean): void {
    const isAdminArea = this.router.url.startsWith('/admin');
    localStorage.removeItem(isAdminArea ? 'admin_token' : 'user_token');
    localStorage.removeItem(isAdminArea ? 'admin_email' : 'user_email');

    if (!skipToast) {
      this.toastr.warning('Sua sessão expirou. Faça login novamente.', 'Sessão expirada');
    }

    this.router.navigate([isAdminArea ? '/admin/login' : '/usuario/login']);
  }

  private exibirMensagemErro(error: HttpErrorResponse): void {
    const serverMessage = error?.error?.erro || error?.error?.mensagem;

    if (error.status === 0) {
      this.toastr.error('Não foi possível conectar ao servidor.', 'Erro de rede');
    } else if (error.status === 403) {
      this.toastr.error(serverMessage || 'Você não tem permissão para esta ação.', 'Acesso negado');
    } else if (error.status === 429) {
      this.toastr.warning(
        serverMessage || 'Limite de requisições para IA atingido. Aguarde alguns instantes.',
        'Muitas requisições'
      );
    } else if (error.status >= 500) {
      this.toastr.error(serverMessage || 'Erro interno no servidor. Tente novamente.', 'Erro no servidor');
    }
  }
}
