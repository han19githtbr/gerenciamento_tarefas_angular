import { TestBed } from '@angular/core/testing';
import {
  HTTP_INTERCEPTORS,
  HttpClient,
  HttpContext
} from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { ErrorInterceptor } from './error.interceptor';
import { SKIP_ERROR_TOAST } from './error-context';
import { AuthService } from '../services/auth.service';

describe('ErrorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let routerSpy: jasmine.SpyObj<Router>;
  let toastrSpy: jasmine.SpyObj<ToastrService>;

  beforeEach(() => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate'], { url: '/usuario/dashboard' });
    toastrSpy = jasmine.createSpyObj('ToastrService', ['error', 'warning']);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: ToastrService, useValue: toastrSpy },
        { provide: AuthService, useValue: {} },
        { provide: HTTP_INTERCEPTORS, useClass: ErrorInterceptor, multi: true }
      ]
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('deve exibir warning e redirecionar para login em erro 401', () => {
    http.get('/api/teste').subscribe({ error: () => {} });

    const req = httpMock.expectOne('/api/teste');
    req.flush({ erro: 'Não autenticado' }, { status: 401, statusText: 'Unauthorized' });

    expect(toastrSpy.warning).toHaveBeenCalled();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/usuario/login']);
  });

  it('deve suprimir toast em requisicao silenciosa com SKIP_ERROR_TOAST', () => {
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    http.get('/api/polling', { context }).subscribe({ error: () => {} });

    const req = httpMock.expectOne('/api/polling');
    req.flush({}, { status: 500, statusText: 'Server Error' });

    expect(toastrSpy.error).not.toHaveBeenCalled();
  });

  it('deve exibir alerta de rate limit em erro 429', () => {
    http.post('/api/ia/gerar-descricao', {}).subscribe({ error: () => {} });

    const req = httpMock.expectOne('/api/ia/gerar-descricao');
    req.flush({ erro: 'Limite atingido' }, { status: 429, statusText: 'Too Many Requests' });

    expect(toastrSpy.warning).toHaveBeenCalledWith('Limite atingido', 'Muitas requisições');
  });
});
