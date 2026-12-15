import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { IaService } from './ia.service';
import { environment } from '../../environments/environment';

describe('IaService', () => {
  let service: IaService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [IaService]
    });
    service = TestBed.inject(IaService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('deve enviar titulo, descricao e departamento ao sugerir prazo', () => {
    const mockResponse = {
      diasSugeridos: 7,
      prazoSugerido: '2026-12-18',
      complexidade: 'Média',
      justificativa: 'Escopo moderado.'
    };

    service.sugerirPrazo('Criar API', 'Endpoints REST', 'Tecnologia').subscribe(res => {
      expect(res).toEqual(mockResponse);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/ia/sugerir-prazo`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      titulo: 'Criar API',
      descricao: 'Endpoints REST',
      departamento: 'Tecnologia'
    });
    req.flush(mockResponse);
  });

  it('deve enviar titulo e departamento ao gerar descricao', () => {
    const mockResponse = { descricao: 'Descrição gerada', gerado: true };

    service.gerarDescricao('Configurar CI', 'DevOps').subscribe(res => {
      expect(res.gerado).toBeTrue();
      expect(res.descricao).toBe('Descrição gerada');
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/ia/gerar-descricao`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ titulo: 'Configurar CI', departamento: 'DevOps', descricaoAtual: '' });
    req.flush(mockResponse);
  });

  it('deve enviar a descricao atual ao aprimorar uma descricao existente', () => {
    const mockResponse = { descricao: 'Descrição aprimorada', gerado: true };

    service.gerarDescricao('Configurar CI', 'DevOps', 'Texto existente').subscribe(res => {
      expect(res.descricao).toBe('Descrição aprimorada');
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/ia/gerar-descricao`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      titulo: 'Configurar CI',
      departamento: 'DevOps',
      descricaoAtual: 'Texto existente'
    });
    req.flush(mockResponse);
  });
});
