import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { AgendamentoPublicoService } from '@/modules/agendamento/agendamento-publico.service';
import {
  HorariosLivresResponseDto,
  ListarHorariosLivresPublicosQueryDto,
  DiasDisponiveisResponseDto,
  ListarDiasDisponiveisPublicosQueryDto,
  CriarAgendamentoPublicoRequestDto,
  AgendamentoResponseDto,
  AgendamentoPublicoDetalheResponseDto,
  CancelarAgendamentoPublicoRequestDto,
  ConsultarAgendamentoPublicoQueryDto,
  ListaAgendamentosPublicosResponseDto,
  ListarAgendamentosPublicosQueryDto,
} from '@/modules/agendamento/contracts';
import {
  toAgendamentoPublicoDetalheResponse,
  toAgendamentoResponse,
  toHorariosLivresResponse,
  toListaAgendamentosPublicosResponse,
} from '@/modules/agendamento/agendamento.mapper';
import { exigirCredencialCliente } from '@/shared/credencial-cliente/credencial-cliente.utils';
import type { TenantContext } from '@/shared/tenant-context/contracts';
import { TenantFromPath } from '@/shared/tenant-context/decorators/tenant-from-path.decorator';

@ApiTags('Agendamento público')
@Controller('publico/s/:subdominio/agendamentos')
export class AgendamentoPublicoController {
  constructor(
    private readonly agendamentoPublicoService: AgendamentoPublicoService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista os agendamentos da cliente identificada' })
  @ApiOkResponse({ type: ListaAgendamentosPublicosResponseDto.Output })
  @ApiBadRequestResponse({ description: 'Credencial ou cursor inválido.' })
  @ApiNotFoundResponse({ description: 'Sessão da cliente não encontrada.' })
  async listar(
    @TenantFromPath() tenant: TenantContext,
    @Query() dados: ListarAgendamentosPublicosQueryDto,
    @Headers('x-cliente-credencial') headerCredencial?: string,
  ) {
    const credencial = exigirCredencialCliente({
      cabecalho: headerCredencial,
      query: dados.credencial,
    });
    return toListaAgendamentosPublicosResponse(
      await this.agendamentoPublicoService.listar({
        salaoId: tenant.salaoId,
        dados: { ...dados, credencial },
      }),
    );
  }

  @Get('horarios-livres')
  @ApiOperation({
    summary: 'Lista horários livres para a cliente identificada',
  })
  @ApiOkResponse({ type: HorariosLivresResponseDto.Output })
  @ApiBadRequestResponse({ description: 'Parâmetros de consulta inválidos.' })
  @ApiNotFoundResponse({
    description: 'Sessão, salão, configuração ou procedimento não encontrado.',
  })
  async listarHorariosLivres(
    @TenantFromPath() tenant: TenantContext,
    @Query() dados: ListarHorariosLivresPublicosQueryDto,
    @Headers('x-cliente-credencial') headerCredencial?: string,
  ) {
    const credencial = headerCredencial || dados.credencial;
    return toHorariosLivresResponse(
      await this.agendamentoPublicoService.listarHorariosLivres({
        salaoId: tenant.salaoId,
        dados: { ...dados, credencial },
      }),
    );
  }

  @Get('dias-disponiveis')
  @ApiOperation({
    summary:
      'Lista os dias com horários disponíveis para a cliente identificada no mês',
  })
  @ApiOkResponse({ type: DiasDisponiveisResponseDto.Output })
  @ApiBadRequestResponse({ description: 'Parâmetros de consulta inválidos.' })
  @ApiNotFoundResponse({
    description: 'Sessão, salão, configuração ou procedimento não encontrado.',
  })
  async listarDiasDisponiveis(
    @TenantFromPath() tenant: TenantContext,
    @Query() dados: ListarDiasDisponiveisPublicosQueryDto,
    @Headers('x-cliente-credencial') headerCredencial?: string,
  ) {
    const credencial = headerCredencial || dados.credencial;
    return this.agendamentoPublicoService.listarDiasDisponiveis({
      salaoId: tenant.salaoId,
      dados: { ...dados, credencial },
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consulta um agendamento da cliente identificada' })
  @ApiOkResponse({ type: AgendamentoPublicoDetalheResponseDto.Output })
  @ApiBadRequestResponse({
    description: 'Identificador ou credencial inválido.',
  })
  @ApiNotFoundResponse({ description: 'Agendamento não encontrado.' })
  async buscarDetalhe(
    @TenantFromPath() tenant: TenantContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() dados: ConsultarAgendamentoPublicoQueryDto,
    @Headers('x-cliente-credencial') headerCredencial?: string,
  ) {
    const credencial = exigirCredencialCliente({
      cabecalho: headerCredencial,
      query: dados.credencial,
    });
    return toAgendamentoPublicoDetalheResponse(
      await this.agendamentoPublicoService.buscarDetalhe({
        id,
        salaoId: tenant.salaoId,
        dados: { ...dados, credencial },
      }),
    );
  }

  @Get(':id/calendario.ics')
  @ApiOperation({ summary: 'Baixa o evento de calendário do agendamento' })
  @ApiProduces('text/calendar')
  @ApiOkResponse({
    description: 'Arquivo de calendário do agendamento.',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiBadRequestResponse({
    description: 'Identificador ou credencial inválido.',
  })
  @ApiNotFoundResponse({ description: 'Agendamento não encontrado.' })
  async baixarCalendario(
    @TenantFromPath() tenant: TenantContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() dados: ConsultarAgendamentoPublicoQueryDto,
    @Headers('x-cliente-credencial') headerCredencial?: string,
  ) {
    const credencial = exigirCredencialCliente({
      cabecalho: headerCredencial,
      query: dados.credencial,
    });
    const calendario = await this.agendamentoPublicoService.gerarCalendario({
      id,
      salaoId: tenant.salaoId,
      dados: { ...dados, credencial },
    });

    return new StreamableFile(Buffer.from(calendario.conteudo, 'utf8'), {
      type: `text/calendar; charset=utf-8; method=${calendario.metodo}`,
      disposition: `attachment; filename="${calendario.nomeArquivo}"`,
    });
  }

  @Patch(':id/cancelar')
  @ApiOperation({ summary: 'Cancela um agendamento da cliente identificada' })
  @ApiOkResponse({ type: AgendamentoPublicoDetalheResponseDto.Output })
  @ApiBadRequestResponse({
    description: 'Identificador ou credencial inválido.',
  })
  @ApiConflictResponse({ description: 'O agendamento já foi encerrado.' })
  @ApiNotFoundResponse({ description: 'Agendamento não encontrado.' })
  async cancelar(
    @TenantFromPath() tenant: TenantContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dados: CancelarAgendamentoPublicoRequestDto,
    @Headers('x-cliente-credencial') headerCredencial?: string,
  ) {
    const credencial = headerCredencial || dados.credencial;
    return toAgendamentoPublicoDetalheResponse(
      await this.agendamentoPublicoService.cancelar({
        id,
        salaoId: tenant.salaoId,
        dados: { ...dados, credencial },
      }),
    );
  }

  @Post()
  @ApiOperation({
    summary:
      'Confirma agendamento sem sinal antecipado da cliente identificada',
  })
  @ApiCreatedResponse({ type: AgendamentoResponseDto.Output })
  @ApiBadRequestResponse({ description: 'Dados ou horário inválidos.' })
  @ApiConflictResponse({
    description:
      'O horário deixou de estar disponível ou o procedimento exige reserva e pagamento.',
  })
  @ApiNotFoundResponse({
    description: 'Sessão, salão, configuração ou procedimento não encontrado.',
  })
  async criar(
    @TenantFromPath() tenant: TenantContext,
    @Body() dados: CriarAgendamentoPublicoRequestDto,
    @Headers('x-cliente-credencial') headerCredencial?: string,
  ) {
    const credencial = headerCredencial || dados.credencial;
    return toAgendamentoResponse(
      await this.agendamentoPublicoService.criar({
        salaoId: tenant.salaoId,
        dados: { ...dados, credencial },
      }),
    );
  }
}
