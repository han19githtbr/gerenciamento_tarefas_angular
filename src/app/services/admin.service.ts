import { Injectable } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { SKIP_LOADING } from '../interceptors/loading-context';
import { SKIP_ERROR_TOAST } from '../interceptors/error-context';

/** Contexto usado para marcar uma requisição como "silenciosa": não aciona o overlay de tela cheia nem toasts de erro. */
function silentContext(silent: boolean): { context: HttpContext } {
  return {
    context: new HttpContext()
      .set(SKIP_LOADING, silent)
      .set(SKIP_ERROR_TOAST, silent)
  };
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private API = environment.apiUrl + '/admin';
  private TAREFAS_API = environment.apiUrl + '/tarefas';
  private PESSOAS_API = environment.apiUrl + '/pessoas';
  private DEPT_API = environment.apiUrl + '/departamentos';

  constructor(private http: HttpClient, private auth: AuthService) {}


  getDashboard(silent = false): Observable<any> {
    return this.http.get<any>(this.API + '/dashboard', silentContext(silent));
  }

  getMensagensPendentes(silent = false): Observable<any[]> {
    return this.http.get<any[]>(this.API + '/mensagens/pendentes', silentContext(silent));
  }

  getMinhasNotificacoes(silent = false): Observable<any[]> {
    return this.http.get<any[]>(
      environment.apiUrl + '/notificacoes/pendentes',
      silentContext(silent)
    );
  }

  marcarNotificacaoLida(id: number): Observable<any> {
    return this.http.put(
      environment.apiUrl + '/notificacoes/ler/' + id,
      {},
      { }
    );
  }

  responderMensagem(mensagemId: number, resposta: string): Observable<any> {
    return this.http.put(
      this.API + '/mensagem/' + mensagemId + '/responder',
      { resposta },
      silentContext(true)
    );
  }

  getContagemEmAndamento(): Observable<{ total: number }> {
    return this.http.get<{ total: number }>(
      this.TAREFAS_API + '/contagemEmAndamento',
      { }
    );
  }

  excluirMensagem(mensagemId: number): Observable<any> {
    return this.http.delete(
      this.API + '/mensagem/' + mensagemId,
      silentContext(true)
    );
  }

  getAllTarefas(): Observable<any[]> {
    return this.http.get<any[]>(this.TAREFAS_API + '/getAllTarefa', { });
  }

  getAllPessoas(): Observable<any[]> {
    return this.http.get<any[]>(this.PESSOAS_API + '/getAllPessoa', { });
  }

  getAllDepartamentos(): Observable<any[]> {
    return this.http.get<any[]>(this.DEPT_API + '/getAllDepartamento', { });
  }

  /*getTarefasVencidas(): Observable<any[]> {
    return this.http.get<any[]>(`${this.API}/tarefas/vencidas/count`);
    // Se quiser a lista completa, crie endpoint GET /tarefas/vencidas no backend
  }*/

  getTarefasVencidas(silent = false): Observable<any[]> {
    return this.http.get<any[]>(`${this.API}/tarefas/vencidas`, silentContext(silent));
  }

  editarTarefa(tarefaId: number, dados: { titulo: string; descricao?: string; prazo?: string }): Observable<any> {
    return this.http.put(`${this.API}/tarefa/${tarefaId}/editar`, dados);
  }

  prorrogarTarefa(tarefaId: number, novoPrazo: string): Observable<any> {
    return this.http.put(`${this.API}/tarefa/${tarefaId}/prorrogar`, { novoPrazo });
  }

  encerrarTarefa(tarefaId: number): Observable<any> {
    return this.http.put(`${this.API}/tarefa/${tarefaId}/encerrar`, {});
  }

  getNotificacoesConclusao(silent = false): Observable<any[]> {
    return this.http.get<any[]>(environment.apiUrl + '/notificacoes/conclusao-pendentes', silentContext(silent));
  }

  aprovarConclusao(notifId: number, tarefaId: number): Observable<any> {
    return this.http.put(
      environment.apiUrl + `/notificacoes/aprovar-conclusao/${notifId}`,
      { tarefaId }
    );
  }

}
