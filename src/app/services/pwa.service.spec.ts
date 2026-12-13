import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { PwaService } from './pwa.service';

describe('PwaService', () => {
  let service: PwaService;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    service = TestBed.inject(PwaService);
  });

  it('atualiza o badge com setAppBadge quando há lembretes', () => {
    const nav: any = navigator;
    const original = nav.setAppBadge;
    const espiao = jasmine.createSpy('setAppBadge').and.returnValue(Promise.resolve());
    nav.setAppBadge = espiao;

    service.atualizarBadge(3);

    expect(espiao).toHaveBeenCalledWith(3);
    nav.setAppBadge = original;
  });

  it('limpa o badge com clearAppBadge quando não há lembretes', () => {
    const nav: any = navigator;
    const original = nav.clearAppBadge;
    const espiao = jasmine.createSpy('clearAppBadge').and.returnValue(Promise.resolve());
    nav.clearAppBadge = espiao;

    service.atualizarBadge(0);

    expect(espiao).toHaveBeenCalled();
    nav.clearAppBadge = original;
  });

  it('não lança erro quando a Badging API não existe', () => {
    expect(() => service.atualizarBadge(2)).not.toThrow();
  });
});
