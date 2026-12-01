import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type {
  AgendamentoResponseDto,
  AvaliacaoHorarioAgendamentoResponseDto,
  AvaliarHorarioAgendamentoQueryDto,
  CriarAgendamentoDto,
  DiasDisponiveisResponseDto,
  HorariosLivresResponseDto,
  ListarDiasDisponiveisQueryDto,
  ListarHorariosLivresQueryDto,
} from '@fluy/schema';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AgendamentosService {
  private readonly http = inject(HttpClient);

  getDiasDisponiveis(
    dados: ListarDiasDisponiveisQueryDto,
  ): Promise<DiasDisponiveisResponseDto> {
    return firstValueFrom(
      this.http.get<DiasDisponiveisResponseDto>(
        '/agendamentos/dias-disponiveis',
        { params: dados },
      ),
    );
  }

  getHorariosLivres(
    dados: ListarHorariosLivresQueryDto,
  ): Promise<HorariosLivresResponseDto> {
    return firstValueFrom(
      this.http.get<HorariosLivresResponseDto>(
        '/agendamentos/horarios-livres',
        { params: dados },
      ),
    );
  }

  avaliarHorario(
    dados: AvaliarHorarioAgendamentoQueryDto,
  ): Promise<AvaliacaoHorarioAgendamentoResponseDto> {
    return firstValueFrom(
      this.http.get<AvaliacaoHorarioAgendamentoResponseDto>(
        '/agendamentos/avaliacao',
        { params: dados },
      ),
    );
  }

  setEntidade(dados: CriarAgendamentoDto): Promise<AgendamentoResponseDto> {
    return firstValueFrom(
      this.http.post<AgendamentoResponseDto>('/agendamentos', dados),
    );
  }
}
