import { Body, Controller, Get, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  AtualizarSalaoRequestDto,
  SalaoAtualResponseDto,
  SalaoSetupResponseDto,
} from '@/modules/salao/contracts';
import { SalaoAtualizacaoService } from '@/modules/salao/salao-atualizacao.service';
import { SalaoConsultaService } from '@/modules/salao/salao-consulta.service';
import {
  toSalaoAtualResponse,
  toSalaoSetupResponse,
} from '@/modules/salao/salao.mapper';
import type { TenantContext } from '@/shared/tenant-context/contracts';
import { TenantFromOwner } from '@/shared/tenant-context/decorators/tenant-from-owner.decorator';

@ApiTags('Salões')
@ApiBearerAuth()
@Controller('saloes')
export class SalaoAtualController {
  constructor(
    private readonly salaoConsultaService: SalaoConsultaService,
    private readonly salaoAtualizacaoService: SalaoAtualizacaoService,
  ) {}

  @Get('eu')
  @ApiOperation({ summary: 'Busca o salão da conta autenticada' })
  @ApiOkResponse({
    description: 'Salão vinculado à conta autenticada.',
    type: SalaoAtualResponseDto.Output,
  })
  @ApiUnauthorizedResponse({
    description: 'Bearer token ausente ou inválido.',
  })
  @ApiNotFoundResponse({ description: 'Salão não encontrado.' })
  async buscar(@TenantFromOwner() tenant: TenantContext) {
    return toSalaoAtualResponse(
      await this.salaoConsultaService.buscarPorId(tenant.salaoId),
    );
  }

  @Put('eu')
  @ApiOperation({ summary: 'Atualiza os dados do salão da conta autenticada' })
  @ApiOkResponse({
    description: 'Dados do salão atualizados.',
    type: SalaoAtualResponseDto.Output,
  })
  @ApiBadRequestResponse({ description: 'Dados inválidos para atualização.' })
  @ApiConflictResponse({ description: 'Este link já está em uso.' })
  @ApiUnauthorizedResponse({
    description: 'Bearer token ausente ou inválido.',
  })
  @ApiNotFoundResponse({ description: 'Salão não encontrado.' })
  async atualizar(
    @TenantFromOwner() tenant: TenantContext,
    @Body() body: AtualizarSalaoRequestDto,
  ) {
    return toSalaoAtualResponse(
      await this.salaoAtualizacaoService.atualizar({
        salaoId: tenant.salaoId,
        dados: body,
      }),
    );
  }

  @Get('eu/setup')
  @ApiOperation({
    summary: 'Busca o status de configuração do salão autenticado',
  })
  @ApiOkResponse({
    description:
      'Status de configuração do salão vinculado à conta autenticada.',
    type: SalaoSetupResponseDto.Output,
  })
  @ApiUnauthorizedResponse({
    description: 'Bearer token ausente ou inválido.',
  })
  @ApiNotFoundResponse({ description: 'Salão não encontrado.' })
  async buscarSetup(@TenantFromOwner() tenant: TenantContext) {
    return toSalaoSetupResponse(
      await this.salaoConsultaService.buscarSetup(tenant.salaoId),
    );
  }
}
