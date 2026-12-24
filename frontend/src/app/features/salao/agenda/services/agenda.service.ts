import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import type {
  AgendaDiaResponseDto,
  AgendamentoDetalheResponseDto,
  AvaliacaoHorarioAgendamentoResponseDto,
  AvaliarHorarioRemarcacaoQueryDto,
  CancelarAgendamentoDto,
  ConcluirAgendamentoDto,
  DiasDisponiveisResponseDto,
  HorariosLivresResponseDto,
  ListarDiasDisponiveisRemarcacaoQueryDto,
  ListarHorariosLivresRemarcacaoQueryDto,
  RemarcarAgendamentoDto,
  ResumoAgendaResponseDto,
} from '@fluy/schema';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AgendaService {
  private readonly http = inject(HttpClient);
  private readonly _agendaDoDia = signal<AgendaDiaResponseDto | null>(null);
  private readonly _agendamento = signal<AgendamentoDetalheResponseDto | null>(
    null,
  );
  private readonly _resumoDoPeriodo = signal<ResumoAgendaResponseDto | null>(
    null,
  );
  private readonly _resumoDaFaixa = signal<ResumoAgendaResponseDto | null>(
    null,
  );

  private requisicaoAgendaId = 0;
  private requisicaoDetalheId = 0;
  private detalheSolicitadoId: string | null = null;
  private diaSolicitado: string | null = null;

  readonly agendaDoDia = this._agendaDoDia.asReadonly();
  readonly agendamento = this._agendamento.asReadonly();
  readonly resumoDoPeriodo = this._resumoDoPeriodo.asReadonly();
  readonly resumoDaFaixa = this._resumoDaFaixa.asReadonly();

  /** Pede à agenda, que fica viva na pilha de telas, que abra neste dia ao voltar. */
  solicitarDia(data: string): void {
    this.diaSolicitado = data;
  }

  consumirDiaSolicitado(): string | null {
    const data = this.diaSolicitado;
    this.diaSolicitado = null;
    return data;
  }

  async getLista(data?: string): Promise<AgendaDiaResponseDto> {
    const requisicaoId = ++this.requisicaoAgendaId;
    const params = data ? new HttpParams().set('data', data) : undefined;
    const agenda = await firstValueFrom(
      this.http.get<AgendaDiaResponseDto>('/agendamentos', { params }),
    );

    // Uma troca de dia mais recente não pode ser desfeita por resposta atrasada.
    if (requisicaoId === this.requisicaoAgendaId) {
      this._agendaDoDia.set(agenda);
    }
    return agenda;
  }

  async getResumo({
    dataInicio,
    dataFim,
  }: {
    dataInicio: string;
    dataFim: string;
  }): Promise<ResumoAgendaResponseDto> {
    // Limpa antes de buscar: manter a contagem do período anterior pintaria
    // números de outro mês na grade enquanto a busca corre ou se ela falhar.
    this._resumoDoPeriodo.set(null);

    const params = new HttpParams()
      .set('data_inicio', dataInicio)
      .set('data_fim', dataFim);
    const resumo = await firstValueFrom(
      this.http.get<ResumoAgendaResponseDto>('/agendamentos/resumo', {
        params,
      }),
    );

    this._resumoDoPeriodo.set(resumo);
    return resumo;
  }

  async getResumoDaFaixa({
    dataInicio,
    dataFim,
  }: {
    dataInicio: string;
    dataFim: string;
  }): Promise<ResumoAgendaResponseDto> {
    const params = new HttpParams()
      .set('data_inicio', dataInicio)
      .set('data_fim', dataFim);
    const resumo = await firstValueFrom(
      this.http.get<ResumoAgendaResponseDto>('/agendamentos/resumo', {
        params,
      }),
    );

    this._resumoDaFaixa.set(resumo);
    return resumo;
  }

  async getEntidade(id: string): Promise<AgendamentoDetalheResponseDto> {
    const requisicaoId = ++this.requisicaoDetalheId;
    this.detalheSolicitadoId = id;
    const agendamento = await firstValueFrom(
      this.http.get<AgendamentoDetalheResponseDto>(`/agendamentos/${id}`),
    );

    // As ações da tela usam o agendamento em memória: uma resposta atrasada
    // faria concluir ou cancelar o agendamento errado.
    if (requisicaoId === this.requisicaoDetalheId) {
      this._agendamento.set(agendamento);
    }
    return agendamento;
  }

  async concluir({
    id,
    dados,
  }: {
    id: string;
    dados: ConcluirAgendamentoDto;
  }): Promise<AgendamentoDetalheResponseDto> {
    const agendamento = await firstValueFrom(
      this.http.patch<AgendamentoDetalheResponseDto>(
        `/agendamentos/${id}/concluir`,
        dados,
      ),
    );

    this.aplicarAlteracaoNoDetalhe(agendamento);
    this.substituirNaAgendaDoDia(agendamento);

    return agendamento;
  }

  async marcarFalta(id: string): Promise<AgendamentoDetalheResponseDto> {
    const agendamento = await firstValueFrom(
      this.http.patch<AgendamentoDetalheResponseDto>(
        `/agendamentos/${id}/marcar-falta`,
        {},
      ),
    );

    this.aplicarAlteracaoNoDetalhe(agendamento);
    this.substituirNaAgendaDoDia(agendamento);

    return agendamento;
  }

  async cancelar({
    id,
    dados,
  }: {
    id: string;
    dados: CancelarAgendamentoDto;
  }): Promise<AgendamentoDetalheResponseDto> {
    const agendamento = await firstValueFrom(
      this.http.patch<AgendamentoDetalheResponseDto>(
        `/agendamentos/${id}/cancelar`,
        dados,
      ),
    );

    this.aplicarAlteracaoNoDetalhe(agendamento);
    this.substituirNaAgendaDoDia(agendamento);

    return agendamento;
  }

  getDiasDisponiveisParaRemarcacao({
    id,
    dados,
  }: {
    id: string;
    dados: ListarDiasDisponiveisRemarcacaoQueryDto;
  }): Promise<DiasDisponiveisResponseDto> {
    return firstValueFrom(
      this.http.get<DiasDisponiveisResponseDto>(
        `/agendamentos/${id}/dias-disponiveis`,
        { params: { ...dados } },
      ),
    );
  }

  getHorariosLivresParaRemarcacao({
    id,
    dados,
  }: {
    id: string;
    dados: ListarHorariosLivresRemarcacaoQueryDto;
  }): Promise<HorariosLivresResponseDto> {
    return firstValueFrom(
      this.http.get<HorariosLivresResponseDto>(
        `/agendamentos/${id}/horarios-livres`,
        { params: { ...dados } },
      ),
    );
  }

  avaliarHorarioParaRemarcacao({
    id,
    dados,
  }: {
    id: string;
    dados: AvaliarHorarioRemarcacaoQueryDto;
  }): Promise<AvaliacaoHorarioAgendamentoResponseDto> {
    return firstValueFrom(
      this.http.get<AvaliacaoHorarioAgendamentoResponseDto>(
        `/agendamentos/${id}/avaliacao`,
        { params: { ...dados } },
      ),
    );
  }

  async remarcar({
    id,
    dados,
  }: {
    id: string;
    dados: RemarcarAgendamentoDto;
  }): Promise<AgendamentoDetalheResponseDto> {
    const agendamento = await firstValueFrom(
      this.http.patch<AgendamentoDetalheResponseDto>(
        `/agendamentos/${id}/remarcar`,
        dados,
      ),
    );

    this.aplicarAlteracaoNoDetalhe(agendamento);
    this.moverNaAgendaDoDia({ agendamento, data: dados.data });

    return agendamento;
  }

  // As notas são gravadas pela feature de notas; aqui só se reflete no
  // detalhe e no card se o agendamento tem observação, sem recarregar a agenda.
  atualizarObservacao({
    id,
    temObservacoes,
  }: {
    id: string;
    temObservacoes: boolean;
  }): void {
    this._agendamento.update((agendamento) =>
      agendamento?.id === id
        ? { ...agendamento, tem_observacoes: temObservacoes }
        : agendamento,
    );
    this._agendaDoDia.update((agenda) =>
      agenda
        ? {
            ...agenda,
            agendamentos: agenda.agendamentos.map((item) =>
              item.id === id
                ? { ...item, tem_observacoes: temObservacoes }
                : item,
            ),
          }
        : agenda,
    );
  }

  atualizarQuantidadeAnexos({
    id,
    quantidade,
  }: {
    id: string;
    quantidade: number;
  }): void {
    this._agendamento.update((agendamento) =>
      agendamento?.id === id
        ? { ...agendamento, quantidade_anexos: quantidade }
        : agendamento,
    );
    this._agendaDoDia.update((agenda) =>
      agenda
        ? {
            ...agenda,
            agendamentos: agenda.agendamentos.map((item) =>
              item.id === id
                ? { ...item, quantidade_anexos: quantidade }
                : item,
            ),
          }
        : agenda,
    );
  }

  private aplicarAlteracaoNoDetalhe(
    agendamento: AgendamentoDetalheResponseDto,
  ): void {
    if (this.detalheSolicitadoId !== agendamento.id) {
      return;
    }

    // Descarta uma consulta em andamento, que traria o estado anterior.
    ++this.requisicaoDetalheId;
    this._agendamento.set(agendamento);
  }

  private substituirNaAgendaDoDia(
    agendamento: AgendamentoDetalheResponseDto,
  ): void {
    this._agendaDoDia.update((agenda) =>
      agenda
        ? {
            ...agenda,
            agendamentos: agenda.agendamentos.map((item) =>
              item.id === agendamento.id ? agendamento : item,
            ),
          }
        : agenda,
    );
  }

  private moverNaAgendaDoDia({
    agendamento,
    data,
  }: {
    agendamento: AgendamentoDetalheResponseDto;
    data: string;
  }): void {
    this._agendaDoDia.update((agenda) => {
      if (!agenda) {
        return agenda;
      }

      const outros = agenda.agendamentos.filter(
        (item) => item.id !== agendamento.id,
      );

      if (agenda.data !== data) {
        return { ...agenda, agendamentos: outros };
      }

      return {
        ...agenda,
        agendamentos: [...outros, agendamento].sort((primeiro, segundo) =>
          primeiro.inicio_em.localeCompare(segundo.inicio_em),
        ),
      };
    });
  }
}
