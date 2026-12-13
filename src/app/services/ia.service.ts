// src/app/services/ia.service.ts
//
// Serviço Angular para comunicação com os endpoints de IA do back-end.

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface SugerirPrazoResponse {
  diasSugeridos: number;
  prazoSugerido: string; // formato ISO: "2026-05-17"
  complexidade: string;  // "Simples" | "Média" | "Complexa" | "Muito complexa"
  justificativa: string; // explicação curta gerada pela IA
  diasUteis?: number;      // dias úteis (seg–sex) estimados; diasSugeridos tem o mesmo valor
  diasCorridos?: number;   // dias de calendário até prazoSugerido
  horasEstimadas?: number; // esforço total estimado (0 = não informado)
  confianca?: string;      // "Alta" | "Média" | "Baixa" (Baixa quando a descrição é vaga/ausente)
}

export interface GerarDescricaoResponse {
  descricao: string;
  gerado: boolean; // false quando a IA falhou/não gerou algo além do título
}

@Injectable({ providedIn: 'root' })
export class IaService {
  private BASE = environment.apiUrl + '/ia';

  constructor(private http: HttpClient) {}

  /**
   * Feature 2 — Sugestão de prazo
   * Envia título, descrição e departamento; recebe dias sugeridos, data ISO,
   * complexidade estimada e a justificativa da IA para a estimativa.
   */
  sugerirPrazo(titulo: string, descricao: string, departamento: string): Observable<SugerirPrazoResponse> {
    return this.http.post<SugerirPrazoResponse>(`${this.BASE}/sugerir-prazo`, {
      titulo,
      descricao,
      departamento
    });
  }

  /**
   * Feature 3 — Geração de descrição
   * Envia o título e o departamento da tarefa; recebe a descrição gerada
   * pela IA e a flag "gerado" indicando se a geração foi bem-sucedida.
   */
  gerarDescricao(titulo: string, departamento: string, descricaoAtual: string = ''): Observable<GerarDescricaoResponse> {
    return this.http.post<GerarDescricaoResponse>(`${this.BASE}/gerar-descricao`, {
      titulo,
      departamento,
      // quando já existe texto, a IA aprimora a descrição em vez de criar do zero
      descricaoAtual
    });
  }
}
