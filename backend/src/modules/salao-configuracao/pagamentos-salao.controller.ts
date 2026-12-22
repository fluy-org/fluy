import { Body, Controller, Get, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { TenantContext } from '@/shared/tenant-context/contracts';
import { TenantFromOwner } from '@/shared/tenant-context/decorators/tenant-from-owner.decorator';
import {
  AtualizarPagamentosSalaoRequestDto,
  PagamentosSalaoResponseDto,
} from '@/modules/salao-configuracao/contracts';
import { toPagamentosSalaoResponse } from '@/modules/salao-configuracao/pagamentos-salao.mapper';
import { RecebimentoPixService } from '@/modules/salao-configuracao/recebimento-pix.service';

@ApiTags('Pagamentos do salão')
@ApiBearerAuth()
@Controller('salao/configuracao/pagamentos')
export class PagamentosSalaoController {
  constructor(private readonly service: RecebimentoPixService) {}

  @Get()
  @ApiOperation({
    summary: 'Busca a configuração de pagamentos e Pix do salão atual',
  })
  @ApiOkResponse({ type: PagamentosSalaoResponseDto.Output })
  @ApiUnauthorizedResponse({ description: 'Bearer token ausente ou inválido.' })
  @ApiNotFoundResponse({ description: 'Configuração do salão não encontrada.' })
  async buscar(@TenantFromOwner() tenant: TenantContext) {
    return toPagamentosSalaoResponse(
      await this.service.buscarPagamentos(tenant.salaoId),
    );
  }

  @Put()
  @ApiOperation({
    summary: 'Atualiza a configuração de pagamentos e Pix do salão atual',
  })
  @ApiOkResponse({ type: PagamentosSalaoResponseDto.Output })
  @ApiBadRequestResponse({
    description: 'Dados de pagamento ou chave Pix inválidos.',
  })
  @ApiUnauthorizedResponse({ description: 'Bearer token ausente ou inválido.' })
  @ApiNotFoundResponse({ description: 'Configuração do salão não encontrada.' })
  async atualizar(
    @TenantFromOwner() tenant: TenantContext,
    @Body() dados: AtualizarPagamentosSalaoRequestDto,
  ) {
    return toPagamentosSalaoResponse(
      await this.service.atualizarPagamentos({
        salaoId: tenant.salaoId,
        dados,
      }),
    );
  }
}
