import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  AtivarAparelhoNotificacaoRequestDto,
  AtualizarPreferenciasNotificacaoRequestDto,
  IdentificarAparelhoNotificacaoRequestDto,
  NotificacaoCelularResponseDto,
  PreferenciasNotificacaoResponseDto,
  SituacaoAparelhoNotificacaoResponseDto,
} from '@/modules/notificacao-celular/contracts';
import {
  toNotificacaoCelularResponse,
  toPreferenciasNotificacaoResponse,
  toSituacaoAparelhoNotificacaoResponse,
} from '@/modules/notificacao-celular/notificacao-celular.mapper';
import { NotificacaoCelularService } from '@/modules/notificacao-celular/notificacao-celular.service';
import type { TenantContext } from '@/shared/tenant-context/contracts';
import { TenantFromOwner } from '@/shared/tenant-context/decorators/tenant-from-owner.decorator';

@ApiTags('Notificações no celular')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Bearer token ausente ou inválido.' })
@Controller('notificacoes-celular')
export class NotificacaoCelularController {
  constructor(private readonly service: NotificacaoCelularService) {}

  @Get()
  @ApiOperation({
    summary: 'Busca a chave pública de envio e as opções do usuário do salão',
  })
  @ApiOkResponse({ type: NotificacaoCelularResponseDto.Output })
  async buscar(@TenantFromOwner() tenant: TenantContext) {
    return toNotificacaoCelularResponse(
      await this.service.buscar(this.obterEscopo(tenant)),
    );
  }

  @Put('aparelho')
  @ApiOperation({
    summary: 'Ativa as notificações no aparelho para a conta atual',
  })
  @ApiOkResponse({ type: SituacaoAparelhoNotificacaoResponseDto.Output })
  @ApiBadRequestResponse({ description: 'Endereço ou chaves inválidos.' })
  @ApiServiceUnavailableResponse({
    description: 'Notificações no celular ainda não configuradas.',
  })
  async ativarAparelho(
    @TenantFromOwner() tenant: TenantContext,
    @Body() dados: AtivarAparelhoNotificacaoRequestDto,
  ) {
    await this.service.ativarAparelho({
      ...this.obterEscopo(tenant),
      endereco: dados.endereco,
      chaves: dados.chaves,
    });

    return toSituacaoAparelhoNotificacaoResponse(true);
  }

  // POST para o endereço do aparelho não ir na URL, que é registrada no log.
  @Post('aparelho/situacao')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Informa se o aparelho pertence à conta atual' })
  @ApiOkResponse({ type: SituacaoAparelhoNotificacaoResponseDto.Output })
  @ApiBadRequestResponse({ description: 'Endereço inválido.' })
  async buscarSituacaoAparelho(
    @TenantFromOwner() tenant: TenantContext,
    @Body() dados: IdentificarAparelhoNotificacaoRequestDto,
  ) {
    return toSituacaoAparelhoNotificacaoResponse(
      await this.service.possuiAparelho({
        ...this.obterEscopo(tenant),
        endereco: dados.endereco,
      }),
    );
  }

  @Post('aparelho/desativar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Desativa as notificações no aparelho' })
  @ApiOkResponse({ type: SituacaoAparelhoNotificacaoResponseDto.Output })
  @ApiBadRequestResponse({ description: 'Endereço inválido.' })
  async desativarAparelho(
    @TenantFromOwner() tenant: TenantContext,
    @Body() dados: IdentificarAparelhoNotificacaoRequestDto,
  ) {
    await this.service.desativarAparelho({
      ...this.obterEscopo(tenant),
      endereco: dados.endereco,
    });

    return toSituacaoAparelhoNotificacaoResponse(false);
  }

  @Patch('preferencias')
  @ApiOperation({ summary: 'Atualiza as opções de notificação no celular' })
  @ApiOkResponse({ type: PreferenciasNotificacaoResponseDto.Output })
  @ApiBadRequestResponse({ description: 'Opções inválidas.' })
  @ApiNotFoundResponse({ description: 'Usuário do salão não encontrado.' })
  async atualizarPreferencias(
    @TenantFromOwner() tenant: TenantContext,
    @Body() dados: AtualizarPreferenciasNotificacaoRequestDto,
  ) {
    return toPreferenciasNotificacaoResponse(
      await this.service.atualizarPreferencias({
        ...this.obterEscopo(tenant),
        dados,
      }),
    );
  }

  private obterEscopo(tenant: TenantContext) {
    return {
      salaoId: tenant.salaoId,
      usuarioSalaoId: tenant.usuarioSalaoId!,
    };
  }
}
