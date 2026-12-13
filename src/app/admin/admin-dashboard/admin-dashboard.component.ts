import { Component, OnInit, OnDestroy, NgZone } from '@angular/core';
import { Subject, interval } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
//import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { AdminService } from '../../services/admin.service';
//import { UsuarioService } from '../../services/usuario.service';
//import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.scss']
})
export class AdminDashboardComponent implements OnInit, OnDestroy {
  adminEmail: string = '';
  statsGerais: any = {
    totalPessoas: 0,
    totalDepartamentos: 0,
    totalTarefas: 0,
    emAndamento: 0,
    pendentes: 0,
    concluidas: 0
  };

  todasTarefas: any[] = [];
  todasPessoas: any[] = [];
  todosDepartamentos: any[] = [];
  mensagensPendentes: any[] = [];
  notificacoesAdmin: any[] = [];
  notificacoesConclusao: any[] = [];
  mensagensOcultas: Set<number> = new Set();
  respostas: { [id: number]: string } = {};
  respondendoMensagem: { [id: number]: boolean } = {};
  excluindoMensagem: { [id: number]: boolean } = {};
  isLoading = true;
  isRefreshing = false;
  mensagensRecolhidas = false;
  activeTab: 'overview' | 'tarefas' | 'pessoas' | 'departamentos' | 'mensagens' = 'overview';
  tarefasVencidas: any[] = [];
  novoPrazo: { [id: number]: string } = {};
  expandedVencidas = false;
  today: string = new Date().toISOString().split('T')[0];
  // Modal de edição de tarefa
  tarefaEmEdicao: any = null;
  edicaoForm: { titulo: string; descricao: string; prazo: string; departamentoId: number | null } = { titulo: '', descricao: '', prazo: '', departamentoId: null };

  private readonly destroy$ = new Subject<void>();

  constructor(
    private auth: AuthService,
    private adminService: AdminService,
    //private http: HttpClient,
    private router: Router,
    private ngZone: NgZone
  ) {}

  ngOnInit(): void {
    this.adminEmail = this.auth.getAdminEmail();
    this.carregarStatsGerais();
    this.carregarDados();
    this.carregarVencidas();
    this.verificarNotificacoesAdmin();
    this.verificarNotificacoesConclusao();
    // Atualiza stats E mensagens a cada 30 segundos usando RxJS + takeUntil.
    // silent=true: são atualizações em segundo plano e não devem acionar
    // o overlay de carregamento em tela cheia nem toasts de erro.
    interval(30000)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.carregarStatsGerais(true);
        this.carregarMensagensPendentes(true);
        this.verificarNotificacoesAdmin(true);
        this.verificarNotificacoesConclusao(true);
        this.carregarVencidas(true);
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  trackById(index: number, item: any): any {
    return item?.id ?? index;
  }

  carregarStatsGerais(silent = false): void {
    this.adminService.getDashboard(silent).subscribe({
      next: (data: any) => {
        this.statsGerais = data;
        this.isLoading = false;
      },
      error: () => { this.isLoading = false; }
    });
  }

  carregarDados(): void {
    this.adminService.getAllTarefas().subscribe({
      next: (d: any) => { this.todasTarefas = d || []; },
      error: () => {}
    });
    this.adminService.getAllPessoas().subscribe({
      next: (d: any) => { this.todasPessoas = d || []; },
      error: () => {}
    });
    this.adminService.getAllDepartamentos().subscribe({
      next: (d: any) => { this.todosDepartamentos = d || []; },
      error: () => {}
    });
    this.carregarMensagensPendentes();
  }


  carregarVencidas(silent = false): void {
    this.adminService.getTarefasVencidas(silent).subscribe({
      next: (tarefas) => this.tarefasVencidas = tarefas,
      error: () => {}
    });
  }

  prorrogarTarefa(tarefaId: number): void {
    const prazo = this.novoPrazo[tarefaId];
    if (!prazo) {
      alert('Informe o novo prazo.');
      return;
    }
    this.adminService.prorrogarTarefa(tarefaId, prazo).subscribe({
      next: () => {
        alert('Tarefa prorrogada com sucesso!');
        this.carregarVencidas();
        this.carregarStatsGerais();
      },
      error: () => alert('Erro ao prorrogar tarefa.')
    });
  }

  encerrarTarefa(tarefaId: number): void {
    if (!confirm('Tem certeza que deseja encerrar esta tarefa?')) return;
    this.adminService.encerrarTarefa(tarefaId).subscribe({
      next: () => {
        alert('Tarefa encerrada com sucesso!');
        this.carregarVencidas();
        this.carregarStatsGerais();
      },
      error: () => alert('Erro ao encerrar tarefa.')
    });
  }


  toggleMensagens(): void {
    this.mensagensRecolhidas = !this.mensagensRecolhidas;
  }

  carregarMensagensPendentes(silent = false): void {
    this.adminService.getMensagensPendentes(silent).subscribe({
      next: (data: any[]) => {
        this.mensagensPendentes = data || [];
      },
      error: () => {}
    });
  }

  verificarNotificacoesAdmin(silent = false): void {
    this.adminService.getMinhasNotificacoes(silent).subscribe({
      next: (notifs: any[]) => {
        this.notificacoesAdmin = notifs || [];
      },
      error: () => {}
    });
  }

  dispensarNotificacaoAdmin(notif: any): void {
    this.adminService.marcarNotificacaoLida(notif.id).subscribe({
      next: () => {
        this.notificacoesAdmin = this.notificacoesAdmin.filter(n => n.id !== notif.id);
      },
      error: () => {}
    });
  }

  irParaMensagens(notif: any): void {
    this.dispensarNotificacaoAdmin(notif);
    this.setTab('mensagens');
  }

  irParaVencidas(notif: any): void {
    this.dispensarNotificacaoAdmin(notif);
    this.carregarVencidas();
    this.expandedVencidas = true;
  }

  toggleOcultarMensagem(id: number): void {
    if (this.mensagensOcultas.has(id)) {
      this.mensagensOcultas.delete(id);
    } else {
      this.mensagensOcultas.add(id);
    }
  }

  excluirMensagemAdmin(mensagemId: number): void {
    if (!confirm('Remover esta mensagem do painel?')) return;
    this.excluindoMensagem[mensagemId] = true;
    this.adminService.excluirMensagem(mensagemId).subscribe({
      next: () => {
        this.excluindoMensagem[mensagemId] = false;
        this.mensagensPendentes = this.mensagensPendentes.filter(m => m.id !== mensagemId);
        this.mensagensOcultas.delete(mensagemId);
      },
      error: () => {
        this.excluindoMensagem[mensagemId] = false;
        alert('Erro ao excluir mensagem');
      }
    });
  }

  responderMensagem(mensagemId: number): void {
    const resposta = this.respostas[mensagemId];
    if (!resposta?.trim()) return;

    this.respondendoMensagem[mensagemId] = true;
    this.adminService.responderMensagem(mensagemId, resposta).subscribe({
      next: () => {
        this.respondendoMensagem[mensagemId] = false;
        this.respostas[mensagemId] = '';
        // Atualização silenciosa: a resposta já tem seu próprio feedback
        // (botão), não precisa acionar o overlay de tela cheia.
        this.carregarMensagensPendentes(true);
      },
      error: () => {
        this.respondendoMensagem[mensagemId] = false;
        alert('Erro ao responder mensagem');
      }
    });
  }

  setTab(tab: 'overview' | 'tarefas' | 'pessoas' | 'departamentos' | 'mensagens'): void {
    this.activeTab = tab;
    if (tab === 'mensagens') {
      this.carregarMensagensPendentes();
    }
  }

  logout(): void {
    this.auth.logoutAdmin();
  }

  voltarInicio(): void {
    this.ngZone.run(() => {
      this.router.navigate(['/']);
    });
  }

  atualizarTudo(): void {
    if (this.isRefreshing) return;
    this.isRefreshing = true;
    this.carregarStatsGerais();
    this.carregarDados();
    this.verificarNotificacoesAdmin();
    setTimeout(() => { this.isRefreshing = false; }, 1500);
  }



  /** Até 5 tarefas não concluídas com prazo, ordenadas pelo prazo mais próximo. */
  get proximosPrazos(): any[] {
    return (this.todasTarefas || [])
      .filter(t => !t.finalizado && t.prazo)
      .sort((a, b) => new Date(a.prazo).getTime() - new Date(b.prazo).getTime())
      .slice(0, 5);
  }

  getStatusBadge(tarefa: any): string {
    if (tarefa.finalizado) return 'concluida';
    if (tarefa.vencida) return 'vencida';
    if (tarefa.emAndamento) return 'andamento';
    if (tarefa.pessoaId || tarefa.pessoa) return 'alocada';
    return 'pendente';
  }

  getStatusLabel(tarefa: any): string {
    if (tarefa.finalizado) return 'Concluída';
    if (tarefa.vencida) return 'Vencida';
    if (tarefa.emAndamento) return 'Em Andamento';
    if (tarefa.pessoaId || tarefa.pessoa) return 'Alocada';
    return 'Pendente';
  }

  formatarDescricao(descricao: string): string {
    if (!descricao) {
      return '';
    }
    const prefixo = 'Descrição gerada automaticamente para a tarefa:';
    if (descricao.startsWith(prefixo)) {
      return descricao.substring(prefixo.length).trim();
    }
    return descricao;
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

  isPrazoUrgente(prazo: any): boolean {
    if (!prazo) return false;
    const diff = new Date(prazo).getTime() - Date.now();
    return diff > 0 && diff < 86400000 * 3;
  }


  abrirEdicaoTarefa(tarefa: any): void {
    this.tarefaEmEdicao = tarefa;
    this.edicaoForm = {
      titulo: tarefa.titulo || '',
      descricao: tarefa.descricao || '',
      prazo: tarefa.prazo ? String(tarefa.prazo).split('T')[0] : '',
      departamentoId: tarefa.departamentoId || null
    };
  }


  verificarNotificacoesConclusao(silent = false): void {
    this.adminService.getNotificacoesConclusao(silent).subscribe({
      next: (notifs: any[]) => { this.notificacoesConclusao = notifs || []; },
      error: () => {}
    });
  }

  aprovarConclusao(notifId: number, tarefaId: number): void {
    this.adminService.aprovarConclusao(notifId, tarefaId).subscribe({
      next: () => {
        this.notificacoesConclusao = this.notificacoesConclusao.filter(n => n.id !== notifId);
        this.carregarDados();
        this.carregarStatsGerais();
      },
      error: () => alert('Erro ao aprovar conclusão.')
    });
  }

  deixarNaEspera(notifId: number): void {
    this.adminService.marcarNotificacaoLida(notifId).subscribe({
      next: () => {
        this.notificacoesConclusao = this.notificacoesConclusao.filter(n => n.id !== notifId);
      },
      error: () => {}
    });
  }


  fecharEdicaoTarefa(): void {
    this.tarefaEmEdicao = null;
  }

  salvarEdicaoTarefa(): void {
    if (!this.tarefaEmEdicao || !this.edicaoForm.titulo.trim()) {
      alert('O título é obrigatório.');
      return;
    }
    this.adminService.editarTarefa(this.tarefaEmEdicao.id, this.edicaoForm).subscribe({
      next: (res: any) => {
        if (res?.success === false) {
          alert(res.mensagem || 'Erro ao salvar.');
          return;
        }
        alert('Tarefa atualizada com sucesso!');
        this.fecharEdicaoTarefa();
        this.carregarDados();
        this.carregarStatsGerais();
        this.carregarVencidas();
      },
      error: () => alert('Erro ao atualizar tarefa.')
    });
  }


}
