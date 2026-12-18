import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { carregarArquivoEmMemoria } from '@app/shared/utils/arquivo';
import type {
  IdentificarClientePublicaDto,
  HorariosLivresResponseDto,
  ListarHorariosLivresPublicosQueryDto,
  DiasDisponiveisResponseDto,
  ListarDiasDisponiveisPublicosQueryDto,
  CriarAgendamentoPublicoDto,
  AgendamentoResponseDto,
  AgendamentoClienteResponseDto,
  AgendamentoPublicoDetalheResponseDto,
  ListaAgendamentosClienteResponseDto,
  ProcedimentoPublicoResponseDto,
  SalaoPublicoResponseDto,
  SessaoClientePublicaResponseDto,
  AnexoAgendamentoResponseDto,
  ListaAnexosAgendamentoResponseDto,
} from '@fluy/schema';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PaginaClienteService {
  private readonly http = inject(HttpClient);
  private readonly _salao = signal<SalaoPublicoResponseDto | null>(null);
  private readonly _procedimentos = signal<ProcedimentoPublicoResponseDto[]>([]);
  private readonly _agendamentos = signal<AgendamentoClienteResponseDto[]>([]);
  private readonly _fusoHorarioAgendamentos = signal<string | null>(null);
  private readonly _proximoCursorAgendamentos = signal<string | null>(null);

  private meusAgendamentosSolicitado = false;

  readonly salao = this._salao.asReadonly();
  readonly procedimentos = this._procedimentos.asReadonly();
  readonly agendamentos = this._agendamentos.asReadonly();
  readonly fusoHorarioAgendamentos = this._fusoHorarioAgendamentos.asReadonly();
  readonly proximoCursorAgendamentos =
    this._proximoCursorAgendamentos.asReadonly();

  /** Pede à página do salão, que pode estar viva na pilha, que abra a lista da cliente. */
  solicitarMeusAgendamentos(): void {
    this.meusAgendamentosSolicitado = true;
  }

  consumirPedidoDeMeusAgendamentos(): boolean {
    const solicitado = this.meusAgendamentosSolicitado;
    this.meusAgendamentosSolicitado = false;
    return solicitado;
  }

  async getEntidade(subdominio: string): Promise<SalaoPublicoResponseDto> {
    const salao = await firstValueFrom(
      this.http.get<SalaoPublicoResponseDto>(
        `/publico/s/${encodeURIComponent(subdominio)}/salao`,
      ),
    );

    this._salao.set(salao);
    return salao;
  }

  consultarSessao(subdominio: string, credencial: string) {
    return firstValueFrom(
      this.http.get<SessaoClientePublicaResponseDto>(
        `/publico/s/${encodeURIComponent(subdominio)}/cliente/sessao`,
        { headers: { 'x-cliente-credencial': credencial } },
      ),
    );
  }

  async revogarSessao(subdominio: string): Promise<void> {
    const credencial = this.obterCredencial(subdominio);
    if (credencial) {
      try {
        await firstValueFrom(
          this.http.delete(
            `/publico/s/${encodeURIComponent(subdominio)}/cliente/sessao`,
            { headers: { 'x-cliente-credencial': credencial } },
          ),
        );
      } catch {
        // Ignora erro de rede para sempre limpar a credencial local
      } finally {
        this.removerCredencial(subdominio);
      }
    } else {
      this.removerCredencial(subdominio);
    }
  }

  identificar(
    subdominio: string,
    dados: IdentificarClientePublicaDto,
  ) {
    return firstValueFrom(
      this.http.post<SessaoClientePublicaResponseDto>(
        `/publico/s/${encodeURIComponent(subdominio)}/cliente/identificacao`,
        dados,
        { headers: { 'x-cliente-credencial': dados.credencial } },
      ),
    );
  }

  async getProcedimentos(subdominio: string): Promise<ProcedimentoPublicoResponseDto[]> {
    const procedimentos = await firstValueFrom(
      this.http.get<ProcedimentoPublicoResponseDto[]>(
        `/publico/s/${encodeURIComponent(subdominio)}/procedimentos`,
      ),
    );

    this._procedimentos.set(procedimentos);
    return procedimentos;
  }

  listarDiasDisponiveis(
    subdominio: string,
    dados: ListarDiasDisponiveisPublicosQueryDto,
  ): Promise<DiasDisponiveisResponseDto> {
    return firstValueFrom(
      this.http.get<DiasDisponiveisResponseDto>(
        `/publico/s/${encodeURIComponent(subdominio)}/agendamentos/dias-disponiveis`,
        {
          params: {
            procedimento_id: dados.procedimento_id,
            mes: dados.mes,
          },
          ...(dados.credencial
            ? { headers: { 'x-cliente-credencial': dados.credencial } }
            : {}),
        },
      ),
    );
  }

  listarHorariosLivres(
    subdominio: string,
    dados: ListarHorariosLivresPublicosQueryDto,
  ): Promise<HorariosLivresResponseDto> {
    return firstValueFrom(
      this.http.get<HorariosLivresResponseDto>(
        `/publico/s/${encodeURIComponent(subdominio)}/agendamentos/horarios-livres`,
        {
          params: {
            procedimento_id: dados.procedimento_id,
            data: dados.data,
          },
          ...(dados.credencial
            ? { headers: { 'x-cliente-credencial': dados.credencial } }
            : {}),
        },
      ),
    );
  }

  criarAgendamento(
    subdominio: string,
    dados: CriarAgendamentoPublicoDto,
  ): Promise<AgendamentoResponseDto> {
    return firstValueFrom(
      this.http.post<AgendamentoResponseDto>(
        `/publico/s/${encodeURIComponent(subdominio)}/agendamentos`,
        dados,
        { headers: { 'x-cliente-credencial': dados.credencial } },
      ),
    );
  }

  async enviarReferencia({
    agendamentoId,
    arquivo,
    credencial,
    subdominio,
  }: {
    agendamentoId: string;
    arquivo: File;
    credencial: string;
    subdominio: string;
  }): Promise<AnexoAgendamentoResponseDto> {
    const arquivoEmMemoria = await carregarArquivoEmMemoria(arquivo);
    const dados = new FormData();
    dados.append('arquivo', arquivoEmMemoria);

    return firstValueFrom(
      this.http.post<AnexoAgendamentoResponseDto>(
        `/publico/s/${encodeURIComponent(subdominio)}/agendamentos/${encodeURIComponent(agendamentoId)}/referencias`,
        dados,
        { headers: { 'x-cliente-credencial': credencial } },
      ),
    );
  }

  listarReferencias({
    agendamentoId,
    credencial,
    subdominio,
  }: {
    agendamentoId: string;
    credencial: string;
    subdominio: string;
  }): Promise<ListaAnexosAgendamentoResponseDto> {
    return firstValueFrom(
      this.http.get<ListaAnexosAgendamentoResponseDto>(
        `/publico/s/${encodeURIComponent(subdominio)}/agendamentos/${encodeURIComponent(agendamentoId)}/referencias`,
        { headers: { 'x-cliente-credencial': credencial } },
      ),
    );
  }

  obterConteudoReferencia({
    agendamentoId,
    credencial,
    id,
    subdominio,
  }: {
    agendamentoId: string;
    credencial: string;
    id: string;
    subdominio: string;
  }): Promise<Blob> {
    return firstValueFrom(
      this.http.get(
        `/publico/s/${encodeURIComponent(subdominio)}/agendamentos/${encodeURIComponent(agendamentoId)}/referencias/${encodeURIComponent(id)}/conteudo`,
        { headers: { 'x-cliente-credencial': credencial }, responseType: 'blob' },
      ),
    );
  }

  async getAgendamentos(
    subdominio: string,
    credencial: string,
    cursor?: string,
  ): Promise<ListaAgendamentosClienteResponseDto> {
    const resposta = await firstValueFrom(
      this.http.get<ListaAgendamentosClienteResponseDto>(
        `/publico/s/${encodeURIComponent(subdominio)}/agendamentos`,
        {
          headers: { 'x-cliente-credencial': credencial },
          ...(cursor ? { params: { cursor } } : {}),
        },
      ),
    );

    this._agendamentos.update((atuais) =>
      cursor ? [...atuais, ...resposta.itens] : resposta.itens,
    );
    this._fusoHorarioAgendamentos.set(resposta.fuso_horario);
    this._proximoCursorAgendamentos.set(resposta.proximo_cursor);
    return resposta;
  }

  getAgendamento(
    subdominio: string,
    id: string,
    credencial: string,
  ): Promise<AgendamentoPublicoDetalheResponseDto> {
    return firstValueFrom(
      this.http.get<AgendamentoPublicoDetalheResponseDto>(
        `/publico/s/${encodeURIComponent(subdominio)}/agendamentos/${encodeURIComponent(id)}`,
        { headers: { 'x-cliente-credencial': credencial } },
      ),
    );
  }

  async cancelarAgendamento(
    subdominio: string,
    id: string,
    credencial: string,
  ): Promise<AgendamentoPublicoDetalheResponseDto> {
    const resposta = await firstValueFrom(
      this.http.patch<AgendamentoPublicoDetalheResponseDto>(
        `/publico/s/${encodeURIComponent(subdominio)}/agendamentos/${encodeURIComponent(id)}/cancelar`,
        { credencial },
        { headers: { 'x-cliente-credencial': credencial } },
      ),
    );

    this._agendamentos.update((agendamentos) =>
      agendamentos.map((agendamento) =>
        agendamento.id === resposta.id
          ? { ...agendamento, estado: resposta.estado }
          : agendamento,
      ),
    );
    return resposta;
  }

  limparAgendamentos(): void {
    this._agendamentos.set([]);
    this._fusoHorarioAgendamentos.set(null);
    this._proximoCursorAgendamentos.set(null);
  }

  salvarRotaPwa(subdominio: string): void {
    localStorage.setItem(
      'fluy:pwa:rota-cliente',
      `/s/${encodeURIComponent(subdominio)}`,
    );
  }

  obterCredencial(subdominio: string): string | null {
    return localStorage.getItem(this.chaveCredencial(subdominio));
  }

  criarCredencial(subdominio: string): string {
    const credencial = crypto.randomUUID();
    localStorage.setItem(this.chaveCredencial(subdominio), credencial);
    return credencial;
  }

  removerCredencial(subdominio: string): void {
    localStorage.removeItem(this.chaveCredencial(subdominio));
  }

  private chaveCredencial(subdominio: string): string {
    return `fluy:cliente:${subdominio}:dispositivo`;
  }
}
