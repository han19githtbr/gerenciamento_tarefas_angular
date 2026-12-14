import { Component, OnInit, Inject } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { AlertModalService } from 'src/app/services/alert-modal.service';
import { Tarefa } from 'src/app/model/Tarefa.model';
import { TarefaService } from 'src/app/services/tarefa.service';
import { ToastrService } from 'ngx-toastr';
import { Departamento } from 'src/app/model/Departamento.model';
import { DepartamentoService } from 'src/app/services/departamento.service';
//import { IaService } from 'src/app/services/ia.service';
import { IaService } from '../../services/ia.service';
import { naoApenasEspacosValidator } from '../../shared/validators/custom-validators';


function getToastOptions() {
  return {
    timeOut: 3000,
    closeButton: true,
    progressBar: true,
    positionClass: 'toast-bottom-right',
    tapToDismiss: true,
    toastClass: 'ngx-toastr',
    titleClass: 'toast-title',
    messageClass: 'toast-message'
  };
}

@Component({
  selector: 'app-adicionar-tarefa',
  templateUrl: './adicionar-tarefa.component.html',
  styleUrls: ['./adicionar-tarefa.component.scss']
})
export class AdicionarTarefaComponent implements OnInit {

  form!: FormGroup;
  title: string = '';
  formDepartment!: FormGroup;
  oldTitle: string = '';
  tarefaButton: string = '';
  disableBox = false;
  tarefa: Tarefa = new Tarefa();
  tarefas: Tarefa[] = [];
  departamentos: Departamento[] = [];

  // ── Estado da IA ─────────────────────────────────────────────────────────
  iaLoadingDescricao = false;   // spinner do botão "Gerar Descrição"
  iaLoadingPrazo     = false;   // spinner do botão "Sugerir Prazo"
  iaFeedback: { tipo: 'ok' | 'aviso' | 'erro'; texto: string; chips?: string[]; desfazer?: boolean } | null = null;
  private iaDesfazer: (() => void) | null = null;
  // ─────────────────────────────────────────────────────────────────────────

  constructor(
    private fb: FormBuilder,
    public dialogRef: MatDialogRef<AdicionarTarefaComponent>,
    private alertModalService: AlertModalService,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private tarefaService: TarefaService,
    public departamentoService: DepartamentoService,
    private toastr: ToastrService,
    private iaService: IaService   // ← NOVO
  ) {
    this.title = data['title'];
    this.tarefa.id = data['id'];
    this.tarefa.titulo = data['titulo'];
    this.tarefa.descricao = data['descricao'];
    this.tarefa.prazo = data['prazo'];
    this.tarefa.ordem_apresentacao = data['ordem_apresentacao'];
    this.oldTitle = data['titulo'];
    this.tarefaButton = data['tarefaButton'];

    if (!this.tarefa.departamento) {
      this.tarefa.departamento = new Departamento();
      this.tarefa.departamento.id = data['departamentoId'];
    }
  }

  ngOnInit() {
    this.form = this.fb.group({
      titulo:        ['', [Validators.required, Validators.maxLength(255), naoApenasEspacosValidator()]],
      descricao:     ['', [Validators.required, naoApenasEspacosValidator()]],
      prazo:         ['', [Validators.required, this.dataValida]],
      departamentoId: ['', Validators.required]
    });

    if (this.tarefaButton === 'Edit') {
      this.form.patchValue({
        titulo:    this.tarefa.titulo   || '',
        descricao: this.tarefa.descricao || '',
        prazo: this.tarefa.prazo
          ? new Date(this.tarefa.prazo).toISOString().split('T')[0]
          : ''
      });
    }

    this.departamentoService.getAllDepartamento().subscribe((data: any) => {
      this.departamentos = data.body;
      if (this.tarefa.departamento?.id && this.tarefaButton === 'Edit') {
        this.form.patchValue({ departamentoId: this.tarefa.departamento.id });
        this.onDepartment();
      }
    });

    this.tarefaService.getAllTarefa().subscribe((data: any) => {
      this.tarefas = data.body;
    });
  }

  // ── Feature 3: Gerar / aprimorar descrição ───────────────────────────────

  /** Rótulo do botão: aprimora quando já existe texto, gera quando está vazio. */
  get temDescricao(): boolean {
    return !!this.form.get('descricao')?.value?.trim();
  }

  gerarDescricaoComIA(): void {
    const titulo = this.form.get('titulo')?.value?.trim();
    if (!titulo) {
      this.iaFeedback = { tipo: 'aviso', texto: 'Preencha o título antes de gerar a descrição.' };
      return;
    }

    const departamento = this.obterNomeDepartamentoSelecionado();
    const descricaoAnterior = this.form.get('descricao')?.value || '';
    const aprimorando = !!descricaoAnterior.trim();

    this.iaLoadingDescricao = true;
    this.iaFeedback = null;

    this.iaService.gerarDescricao(titulo, departamento, descricaoAnterior.trim()).subscribe({
      next: (res) => {
        this.iaLoadingDescricao = false;

        if (!res.gerado) {
          // A IA não conseguiu gerar algo além do título (chave ausente, erro na API ou
          // resposta praticamente igual ao título) — é um aviso real, não um sucesso.
          this.iaFeedback = { tipo: 'aviso',
            texto: 'IA indisponível no momento. Escreva a descrição manualmente ou tente novamente.' };
          return;
        }

        this.form.patchValue({ descricao: res.descricao });
        this.form.get('descricao')?.markAsDirty();
        this.iaDesfazer = () => this.form.patchValue({ descricao: descricaoAnterior });
        this.iaFeedback = { tipo: 'ok',
          texto: aprimorando ? 'Descrição aprimorada pela IA. Revise antes de salvar.'
                             : 'Descrição gerada pela IA. Revise antes de salvar.',
          desfazer: aprimorando };
      },
      error: () => {
        this.iaFeedback = { tipo: 'erro', texto: 'Erro ao gerar a descrição. Tente novamente.' };
        this.iaLoadingDescricao = false;
      }
    });
  }

  // ── Feature 2: Sugerir prazo ─────────────────────────────────────────────

  sugerirPrazoComIA(): void {
    const titulo    = this.form.get('titulo')?.value?.trim();
    const descricao = this.form.get('descricao')?.value?.trim() || '';

    if (!titulo) {
      this.iaFeedback = { tipo: 'aviso', texto: 'Preencha o título antes de sugerir o prazo.' };
      return;
    }

    const departamento = this.obterNomeDepartamentoSelecionado();
    const prazoAnterior = this.form.get('prazo')?.value || '';

    this.iaLoadingPrazo = true;
    this.iaFeedback = null;

    // A descrição vai exatamente como está (vazia inclusive): o servidor reduz a confiança
    // da estimativa quando ela é vaga, em vez de tratar o título como se fosse a descrição.
    this.iaService.sugerirPrazo(titulo, descricao, departamento).subscribe({
      next: (res) => {
        this.form.patchValue({ prazo: res.prazoSugerido });
        this.form.get('prazo')?.markAsDirty();
        this.iaDesfazer = () => this.form.patchValue({ prazo: prazoAnterior });

        const dias = res.diasUteis ?? res.diasSugeridos;
        const chips: string[] = [
          `${dias} ${dias === 1 ? 'dia útil' : 'dias úteis'} · ${this.formatarData(res.prazoSugerido)}`,
          `Complexidade: ${res.complexidade}`
        ];
        if (res.horasEstimadas) { chips.push(`~${res.horasEstimadas}h de esforço`); }
        if (res.confianca)      { chips.push(`Confiança: ${res.confianca}`); }

        const baixa = (res.confianca || '').toLowerCase().startsWith('baix');
        this.iaFeedback = {
          tipo: baixa ? 'aviso' : 'ok',
          texto: res.justificativa + (baixa && !descricao
            ? ' Detalhe a descrição para uma estimativa mais precisa.' : ''),
          chips,
          desfazer: !!prazoAnterior
        };
        this.iaLoadingPrazo = false;
      },
      error: () => {
        this.iaFeedback = { tipo: 'erro', texto: 'Erro ao sugerir o prazo. Tente novamente.' };
        this.iaLoadingPrazo = false;
      }
    });
  }

  /** Reverte o último preenchimento feito pela IA (descrição ou prazo). */
  desfazerIA(): void {
    if (this.iaDesfazer) { this.iaDesfazer(); }
    this.iaDesfazer = null;
    this.iaFeedback = null;
  }

  /**
   * Resolve o nome do departamento atualmente selecionado no formulário,
   * usado para dar contexto às Features 2 e 3 da IA. Retorna string vazia
   * se nenhum departamento estiver selecionado ainda.
   */
  private obterNomeDepartamentoSelecionado(): string {
    const deptId = this.form.get('departamentoId')?.value;
    if (!deptId) {
      return '';
    }
    const departamento = this.departamentos.find(d => d.id === +deptId);
    return departamento?.titulo || '';
  }

  private formatarData(iso: string): string {
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }

  // ─────────────────────────────────────────────────────────────────────────

  fecharCadastrarDialog(): void { this.dialogRef.close(); }

  onDepartment() {
    const deptId = this.form.get('departamentoId')?.value;
    if (deptId) {
      if (!this.tarefa.departamento) this.tarefa.departamento = new Departamento();
      this.tarefa.departamento.id = +deptId;
    }
  }

  showSuccess(message: string) { this.toastr.success(message, 'Sucesso', getToastOptions()); }
  showError(message: string)   { this.toastr.error(message,   'Erro',    getToastOptions()); }

  dataValida(control: FormControl) {
    const inputDate = new Date(control.value);
    if (isNaN(inputDate.getTime())) return { dataInvalida: true };
    return null;
  }

  submit(form: any) {
    this.disableBox = true;

    if (this.form.invalid) {
      this.disableBox = false;
      this.marcarCamposComoMarcados();
      return;
    }

    this.tarefa.titulo    = this.form.get('titulo')?.value;
    this.tarefa.descricao = this.form.get('descricao')?.value;
    this.tarefa.prazo     = this.form.get('prazo')?.value;

    this.onDepartment();

    const deptId = this.form.get('departamentoId')?.value;
    if (!deptId) {
      this.disableBox = false;
      this.showError('Selecione um departamento.');
      return;
    }

    const payload = {
      id:                  this.tarefa.id,
      titulo:              this.tarefa.titulo,
      descricao:           this.tarefa.descricao,
      prazo:               this.tarefa.prazo,
      departamento:        { id: +deptId },
      ordem_apresentacao:  this.tarefa.ordem_apresentacao
    };

    if (this.tarefaButton === 'Create') {
      this.tarefaService.salvarTarefa(payload).subscribe({
        next: (response: any) => {
          if (response.body?.success) {
            this.showSuccess(response.body.mensagem || 'A tarefa foi salva com sucesso.');
            this.dialogRef.close({ success: true, tarefa: response.body });
          } else {
            this.disableBox = false;
            this.showError(response.body?.mensagem || 'Erro ao salvar a tarefa');
          }
        },
        error: () => {
          this.disableBox = false;
          this.showError('Erro de conexão com o servidor. Verifique se o back-end está rodando.');
        }
      });
    } else {
      const nomeTarefa = encodeURIComponent(this.oldTitle);
      this.tarefaService.alterarTarefa(nomeTarefa, payload).subscribe({
        next: (response: any) => {
          if (response.body?.success) {
            this.showSuccess(response.body.mensagem || 'A tarefa foi alterada com sucesso.');
            this.dialogRef.close(response.body);
          } else {
            this.disableBox = false;
            this.showError(response.body?.mensagem || 'Erro ao alterar a tarefa');
          }
        },
        error: () => {
          this.disableBox = false;
          this.showError('Erro de conexão com o servidor.');
        }
      });
    }
  }

  private marcarCamposComoMarcados() {
    Object.keys(this.form.controls).forEach(key => this.form.get(key)?.markAsTouched());
    if (this.form.get('titulo')?.hasError('required'))       this.showError('O título é obrigatório.');
    if (this.form.get('descricao')?.hasError('required'))    this.showError('A descrição é obrigatória.');
    if (this.form.get('prazo')?.hasError('required'))        this.showError('O prazo é obrigatório.');
    if (this.form.get('departamentoId')?.hasError('required')) this.showError('Selecione um departamento.');
  }
}
