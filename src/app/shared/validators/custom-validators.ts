import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Garante que campos de texto obrigatorios nao sejam preenchidos apenas com espacos.
 */
export function naoApenasEspacosValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    if (typeof value === 'string' && value.length > 0 && value.trim().length === 0) {
      return { apenasEspacos: true };
    }
    return null;
  };
}
