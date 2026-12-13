import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, timer } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AuthService } from '../../services/auth.service';
import { UsuarioService } from '../../services/usuario.service';
import { PwaService, TIPO_LEMBRETE_PRAZO } from '../../services/pwa.service';

@Component({
  selector: 'app-usuario-dashboard',
  templateUrl: './usuario-dashboard.component.html',
  styleUrls: ['./usuario-dashboard.component.scss']
})
export class UsuarioDashboardComponent implements OnInit, OnDestroy {
  userEmail: string = '';
  minhasTarefas: any[] = [];
  notificacoes: any[] = [];
  novasMensagens: { [tarefaId: number]: string } = {};
  enviandoMensagemAdmin: { [tarefaId: number]: boolean } = {};
  enviandoMensagemIa: { [tarefaId: number]: boolean } = {};
  mensagensOcultas: Set<number> = new Set();
  tarefasExpandidas: { [tarefaId: number]: boolean } = {};
  respostasVencimento: { [notifId: number]: string } = {};
  isLoading = true;
  alertasEstado: 'indisponivel' | 'disponivel' | 'ativo' | 'bloqueado' = 'indisponivel';
  ativandoAlertas = false;
  msgAlertas = '';
  private readonly destroy$ = new Subject<void>();

  // Stats
  get totalTarefas(): number { return this.minhasTarefas.length; }
  get pendentes(): number { return this.minhasTarefas.filter(t => !t.emAndamento && !t.finalizado).length; }
  get emAndamento(): number { return this.minhasTarefas.filter(t => t.emAndamento && !t.finalizado).length; }
  get concluidas(): number { return this.minhasTarefas.filter(t => t.finalizado).length; }

  constructor(
    private auth: AuthService,
    private usuarioService: UsuarioService,
    private pwa: PwaService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.userEmail = this.auth.getUserEmail();
    this.carregarMinhasTarefas();
    this.iniciarPollingNotificacoes();
    this.avaliarEstadoAlertas();
    this.pwa.atualizarNotificacoes$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.verificarNotificacoes());
  }

  carregarMinhasTarefas(): void {
    this.isLoading = true;
    this.usuarioService.getMinhasTarefas().subscribe({
      next: (data: any[]) => {
        this.minhasTarefas = data || [];
        this.isLoading = false;
      },
      error: () => { this.isLoading = false; }
    });
  }

  iniciarTarefa(tarefaId: number): void {
    this.usuarioService.iniciarTarefa(tarefaId).subscribe({
      next: () => this.carregarMinhasTarefas(),
      error: (err) => alert(err?.error?.message || 'Erro ao iniciar tarefa')
    });
  }

  enviarNotificacaoConclusao(tarefaId: number): void {
    if (!confirm('Confirma que esta tarefa foi concluída? O administrador será notificado para aprovação.')) return;
    this.usuarioService.enviarNotificacaoConclusao(tarefaId).subscribe({
      next: () => {
        alert('Notificação enviada! Aguarde a aprovação do administrador.');
        this.carregarMinhasTarefas();
      },
      error: (err) => alert(err?.error?.erro || 'Erro ao enviar notificação de conclusão.')
    });
  }

  toggleMensagens(tarefaId: number): void {
    this.tarefasExpandidas[tarefaId] = !this.tarefasExpandidas[tarefaId];
  }

  enviarMensagem(tarefaId: number): void {
    this.enviarMensagemAdmin(tarefaId);
  }

  enviarMensagemAdmin(tarefaId: number): void {
    const texto = this.novasMensagens[tarefaId];
    if (!texto?.trim()) return;
    this.enviandoMensagemAdmin[tarefaId] = true;
    this.usuarioService.enviarMensagem(tarefaId, texto).subscribe({
      next: () => {
        this.novasMensagens[tarefaId] = '';
        this.enviandoMensagemAdmin[tarefaId] = false;
        this.carregarMinhasTarefas();
      },
      error: () => {
        this.enviandoMensagemAdmin[tarefaId] = false;
        alert('Erro ao enviar mensagem ao administrador');
      }
    });
  }

  enviarMensagemIa(tarefaId: number): void {
    const texto = this.novasMensagens[tarefaId];
    if (!texto?.trim()) return;
    this.enviandoMensagemIa[tarefaId] = true;
    this.usuarioService.enviarMensagemParaIa(tarefaId, texto).subscribe({
      next: () => {
        this.novasMensagens[tarefaId] = '';
        this.enviandoMensagemIa[tarefaId] = false;
        this.carregarMinhasTarefas();
      },
      error: () => {
        this.enviandoMensagemIa[tarefaId] = false;
        alert('Erro ao enviar dúvida para IA');
      }
    });
  }

  isRespostaIa(msg: any): boolean {
    return msg?.respondidaPorIa || msg?.adminEmail === 'ia-assistente@sistema.com';
  }

  formatarDataMensagem(data: string | Date | null | undefined): string {
    if (!data) return '';
    const dataNormalizada = typeof data === 'string'
      ? this.normalizarDataSemFusoComoUtc(data)
      : data;
    const date = new Date(dataNormalizada);

    if (Number.isNaN(date.getTime())) return '';

    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(date).replace(',', '');
  }

  private normalizarDataSemFusoComoUtc(data: string): string {
    const valor = data.trim().replace(/\.(\d{3})\d+/, '.$1');
    const possuiFuso = /([zZ]|[+-]\d{2}:?\d{2})$/.test(valor);
    return possuiFuso ? valor : `${valor}Z`;
  }

  toggleOcultarMensagem(msgId: number): void {
    if (this.mensagensOcultas.has(msgId)) {
      this.mensagensOcultas.delete(msgId);
    } else {
      this.mensagensOcultas.add(msgId);
    }
  }

  excluirMensagemUsuario(tarefaId: number, msgId: number): void {
    if (!confirm('Remover esta mensagem?')) return;
    this.usuarioService.excluirMensagem(msgId).subscribe({
      next: () => {
        const tarefa = this.minhasTarefas.find(t => t.id === tarefaId);
        if (tarefa) {
          tarefa.mensagens = tarefa.mensagens.filter((m: any) => m.id !== msgId);
        }
        this.mensagensOcultas.delete(msgId);
      },
      error: () => alert('Erro ao excluir mensagem')
    });
  }

  iniciarPollingNotificacoes(): void {
    timer(0, 120000)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.verificarNotificacoes());
  }

  verificarNotificacoes(): void {
    this.usuarioService.getNotificacoes().subscribe({
      next: (notifs: any[]) => {
        this.notificacoes = notifs || [];
        this.sincronizarBadge();
      },
      error: () => {}
    });
  }

  /** Número vermelho no ícone do app = lembretes de prazo (D-1) ainda não lidos. */
  private sincronizarBadge(): void {
    const lembretes = this.notificacoes.filter(n => n.tipo === TIPO_LEMBRETE_PRAZO);
    this.pwa.atualizarBadge(lembretes.length);
    this.pwa.fecharNotificacoesObsoletas(lembretes.map(n => 'lembrete-' + n.tarefaId));
  }

  private avaliarEstadoAlertas(): void {
    if (!this.pwa.suportaPush) {
      this.alertasEstado = 'indisponivel';
    } else if (this.pwa.permissao === 'granted') {
      this.alertasEstado = 'ativo';
      this.pwa.sincronizarInscricao();
    } else if (this.pwa.permissao === 'denied') {
      this.alertasEstado = 'bloqueado';
    } else {
      this.alertasEstado = 'disponivel';
    }
  }

  async ativarAlertas(): Promise<void> {
    this.ativandoAlertas = true;
    this.msgAlertas = '';
    const resultado = await this.pwa.ativarAlertas();
    this.ativandoAlertas = false;
    if (resultado === 'ok') {
      this.alertasEstado = 'ativo';
      this.msgAlertas = 'Alertas ativados neste aparelho.';
    } else if (resultado === 'negado') {
      this.alertasEstado = this.pwa.permissao === 'denied' ? 'bloqueado' : 'disponivel';
      this.msgAlertas = 'Permissão não concedida.';
    } else if (resultado === 'indisponivel') {
      this.msgAlertas = 'Os alertas ainda não estão disponíveis no servidor. Tente mais tarde.';
    } else {
      this.msgAlertas = 'Não foi possível ativar os alertas. Tente novamente.';
    }
  }

  testarAlertas(): void {
    this.msgAlertas = '';
    this.pwa.enviarTeste().subscribe({
      next: (r) => {
        this.msgAlertas = r.enviados > 0
          ? 'Alerta de teste enviado. Ele deve aparecer em instantes.'
          : 'Nenhum aparelho recebeu o teste. Desative e ative os alertas novamente.';
      },
      error: () => { this.msgAlertas = 'Não foi possível enviar o teste agora.'; }
    });
  }

  dispensarNotificacao(notif: any): void {
    this.usuarioService.marcarNotificacaoLida(notif.id).subscribe({
      next: () => {
        this.notificacoes = this.notificacoes.filter(n => n.id !== notif.id);
        this.sincronizarBadge();
      },
      error: () => {}
    });
  }

  responderVencimento(notif: any): void {
    const opcao = this.respostasVencimento[notif.id];
    if (!opcao) {
      alert('Selecione uma opção (A ou B) antes de enviar.');
      return;
    }
    this.usuarioService.responderVencimento(notif.id, opcao).subscribe({
      next: () => {
        // Remove a notificação do banner após resposta
        this.notificacoes = this.notificacoes.filter(n => n.id !== notif.id);
      },
      error: () => alert('Erro ao enviar resposta.')
    });
  }

  getStatusLabel(tarefa: any): string {
    if (tarefa.finalizado) return 'Concluída';
    if (tarefa.vencida) return 'Vencida';
    if (tarefa.emAndamento) return 'Em Andamento';
    return 'Pendente';
  }

  getStatusClass(tarefa: any): string {
    if (tarefa.finalizado) return 'status-concluida';
    if (tarefa.vencida) return 'status-vencida';
    if (tarefa.emAndamento) return 'status-andamento';
    return 'status-pendente';
  }

  isPrazoProximo(prazo: any): boolean {
    if (!prazo) return false;
    const diff = new Date(prazo).getTime() - Date.now();
    return diff > 0 && diff < 86400000 * 2;
  }

  logout(): void {
    // Remove a inscrição push antes de sair para que outro usuário deste aparelho não receba estes alertas.
    this.pwa.atualizarBadge(0);
    this.pwa.desativarAlertas().then(() => this.auth.logoutUser(), () => this.auth.logoutUser());
  }

  trackById(index: number, item: any): any {
    return item?.id ?? index;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
