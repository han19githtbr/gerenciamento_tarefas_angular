import { HttpContextToken } from '@angular/common/http';

/**
 * Quando true, o ErrorInterceptor nao exibe toast automatico de erro para a
 * requisicao (util em polling em segundo plano).
 */
export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);
