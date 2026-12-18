import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  ConsultarPagamentoPixQueryDto,
  ConsultarRetornoPagamentoQueryDto,
  CriarReservaRequestDto,
  IniciarPagamentoPixRequestDto,
  PagamentoPixResponseDto,
  ReservaPixResponseDto,
  RetornoPagamentoPublicoResponseDto,
  SimularPagamentoPixRequestDto,
  SimularPagamentoPixResponseDto,
} from '@/modules/pagamento/contracts';
import {
  toPagamentoPixResponse,
  toReservaPixResponse,
} from '@/modules/pagamento/pagamento.mapper';
import {
  InstituicoesPixResponseDto,
  RecebimentoPixPublicoResponseDto,
} from '@/modules/pagamento/contracts';
import { PagamentoPublicoService } from '@/modules/pagamento/pagamento-publico.service';
import { PagamentoService } from '@/modules/pagamento/pagamento.service';
import { PagamentoSimulacaoService } from '@/modules/pagamento/pagamento-simulacao.service';
import { exigirCredencialCliente } from '@/shared/credencial-cliente/credencial-cliente.utils';
import type { TenantContext } from '@/shared/tenant-context/contracts';
import { TenantFromOwner } from '@/shared/tenant-context/decorators/tenant-from-owner.decorator';
import { TenantFromPath } from '@/shared/tenant-context/decorators/tenant-from-path.decorator';
import { Public } from '@/modules/auth/decorators/public.decorator';

@ApiTags('Pagamento público')
@Controller('publico/s/:subdominio/reservas')
export class PagamentoPublicoController {
  constructor(private readonly service: PagamentoPublicoService) {}

  @ApiBadGatewayResponse({
    description: 'Resposta inválida do provedor de pagamento.',
  })
  @Get('instituicoes')
  @ApiOperation({
    summary: 'Lista instituições disponíveis para pagamento Pix',
  })
  @ApiOkResponse({ type: InstituicoesPixResponseDto.Output })
  @ApiNotFoundResponse({ description: 'Salão não encontrado.' })
  @ApiServiceUnavailableResponse({
    description: 'Pagamento online indisponível.',
  })
  listarInstituicoes(@TenantFromPath() tenant: TenantContext) {
    return this.service.listarInstituicoes(tenant.salaoId);
  }

  @Get('checkout')
  @ApiOperation({
    summary: 'Consulta os dados públicos de recebimento do salão',
  })
  @ApiOkResponse({ type: RecebimentoPixPublicoResponseDto.Output })
  @ApiNotFoundResponse({ description: 'Recebimento Pix não cadastrado.' })
  @ApiServiceUnavailableResponse({
    description: 'Pagamento online indisponível.',
  })
  consultarCheckout(@TenantFromPath() tenant: TenantContext) {
    return this.service.consultarCheckout(tenant.salaoId);
  }

  @Post()
  @ApiOperation({ summary: 'Reserva um horário para pagamento Pix' })
  @ApiCreatedResponse({ type: ReservaPixResponseDto.Output })
  @ApiBadRequestResponse({ description: 'Dados ou horário inválidos.' })
  @ApiConflictResponse({ description: 'O horário deixou de estar disponível.' })
  @ApiNotFoundResponse({
    description:
      'Salão, sessão, procedimento ou recebimento Pix não encontrado.',
  })
  @ApiServiceUnavailableResponse({
    description: 'Pagamento online indisponível.',
  })
  async reservar(
    @TenantFromPath() tenant: TenantContext,
    @Body() dados: CriarReservaRequestDto,
    @Headers('x-cliente-credencial') headerCredencial?: string,
  ) {
    const credencial = headerCredencial || dados.credencial;
    return toReservaPixResponse(
      await this.service.reservar({
        salaoId: tenant.salaoId,
        dados: { ...dados, credencial },
      }),
    );
  }

  @ApiBadGatewayResponse({
    description: 'Resposta inválida do provedor de pagamento.',
  })
  @Post(':id/pagamentos')
  @ApiOperation({ summary: 'Inicia uma cobrança Pix para a reserva' })
  @ApiCreatedResponse({ type: PagamentoPixResponseDto.Output })
  @ApiBadRequestResponse({ description: 'Dados ou cotação inválidos.' })
  @ApiConflictResponse({
    description: 'Reserva expirada ou tentativa de pagamento incompatível.',
  })
  @ApiNotFoundResponse({
    description: 'Reserva ou sessão da cliente não encontrada.',
  })
  @ApiServiceUnavailableResponse({
    description: 'Pagamento online indisponível.',
  })
  async iniciar(
    @TenantFromPath() tenant: TenantContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dados: IniciarPagamentoPixRequestDto,
    @Headers('x-cliente-credencial') headerCredencial?: string,
  ) {
    const credencial = headerCredencial || dados.credencial;
    return toPagamentoPixResponse(
      await this.service.iniciar({
        salaoId: tenant.salaoId,
        agendamentoId: id,
        dados: { ...dados, credencial },
      }),
    );
  }

  @ApiBadGatewayResponse({
    description: 'Resposta inválida do provedor de pagamento.',
  })
  @ApiConflictResponse({
    description: 'Origem ou valor da cobrança incompatível.',
  })
  @Get(':id/pagamento')
  @ApiOperation({ summary: 'Consulta o pagamento de uma reserva' })
  @ApiOkResponse({ type: PagamentoPixResponseDto.Output })
  @ApiBadRequestResponse({
    description: 'Identificador ou credencial inválida.',
  })
  @ApiNotFoundResponse({
    description: 'Pagamento ou sessão da cliente não encontrada.',
  })
  @ApiServiceUnavailableResponse({
    description: 'Pagamento online indisponível.',
  })
  async consultar(
    @TenantFromPath() tenant: TenantContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() dados: ConsultarPagamentoPixQueryDto,
    @Headers('x-cliente-credencial') headerCredencial?: string,
  ) {
    const credencial = exigirCredencialCliente({
      cabecalho: headerCredencial,
      query: dados.credencial,
    });
    return toPagamentoPixResponse(
      await this.service.consultar({
        salaoId: tenant.salaoId,
        agendamentoId: id,
        credencial,
      }),
    );
  }
}

@ApiTags('Pagamento fake de desenvolvimento')
@ApiBearerAuth()
@Controller('salao/pagamentos/fake')
export class PagamentoFakeController {
  constructor(private readonly service: PagamentoSimulacaoService) {}

  @Post(':id/simular')
  @ApiOperation({
    summary: 'Simula uma notificação de pagamento no desenvolvimento',
  })
  @ApiCreatedResponse({ type: SimularPagamentoPixResponseDto.Output })
  @ApiBadRequestResponse({
    description: 'Cobrança fake já encerrada ou expirada.',
  })
  @ApiUnauthorizedResponse({ description: 'Bearer token ausente ou inválido.' })
  @ApiNotFoundResponse({ description: 'Cobrança não encontrada neste salão.' })
  @ApiServiceUnavailableResponse({
    description: 'Simulação indisponível neste ambiente.',
  })
  async simular(
    @TenantFromOwner() tenant: TenantContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dados: SimularPagamentoPixRequestDto,
  ) {
    await this.service.simular({
      salaoId: tenant.salaoId,
      cobrancaId: id,
      resultado: dados.resultado,
    });
    return { processado: true as const };
  }
}

@ApiTags('Pagamento público')
@Controller('publico/pagamentos')
export class PagamentoRetornoPublicoController {
  constructor(private readonly service: PagamentoService) {}

  @Get('retorno')
  @Public()
  @ApiOperation({
    summary: 'Consulta a situação do agendamento pelo identificador da cobrança',
  })
  @ApiOkResponse({ type: RetornoPagamentoPublicoResponseDto.Output })
  async consultarRetorno(@Query() query: ConsultarRetornoPagamentoQueryDto) {
    return this.service.buscarRetornoPorIdentificador(
      query.identificadorPagamento,
    );
  }
}
