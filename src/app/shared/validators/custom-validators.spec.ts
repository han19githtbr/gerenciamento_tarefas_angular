import { FormControl } from '@angular/forms';
import { naoApenasEspacosValidator } from './custom-validators';

describe('naoApenasEspacosValidator', () => {
  const validator = naoApenasEspacosValidator();

  it('deve retornar erro apenasEspacos quando preenchido apenas com espacos', () => {
    const control = new FormControl('   ');
    expect(validator(control)).toEqual({ apenasEspacos: true });
  });

  it('deve retornar null para texto valido', () => {
    const control = new FormControl('Implementar testes');
    expect(validator(control)).toBeNull();
  });

  it('deve retornar null para string vazia (delegando ao Validators.required)', () => {
    const control = new FormControl('');
    expect(validator(control)).toBeNull();
  });
});
