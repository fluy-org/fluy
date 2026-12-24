import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import type { Env } from '@/config/env.schema';
import { Public } from '@/modules/auth/decorators/public.decorator';
import type { TenantContext } from '@/shared/tenant-context/contracts';
import { TenantFromHost } from '@/shared/tenant-context/decorators/tenant-from-host.decorator';
import { TenantFromPath } from '@/shared/tenant-context/decorators/tenant-from-path.decorator';
import { ProcedimentoPublicoResponseDto } from '@/modules/procedimento/contracts';
import { toProcedimentoPublicoResponse } from '@/modules/procedimento/procedimento.mapper';
import { ProcedimentoService } from '@/modules/procedimento/procedimento.service';

@ApiTags('Catálogo público')
@Controller('publico')
export class ProcedimentoPublicoController {
  constructor(
    private readonly procedimentoService: ProcedimentoService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Get('s/:subdominio/procedimentos')
  @ApiOperation({ summary: 'Lista o catálogo público pela URL do salão' })
  @ApiOkResponse({
    description: 'Procedimentos ativos do salão informado na URL.',
    type: [ProcedimentoPublicoResponseDto.Output],
  })
  @ApiNotFoundResponse({ description: 'Salão não encontrado.' })
  listarPorSubdominio(@TenantFromPath() tenant: TenantContext) {
    return this.mapearCatalogo(tenant.salaoId);
  }

  @Get('procedimentos')
  @ApiOperation({ summary: 'Lista o catálogo público do salão' })
  @ApiOkResponse({
    description:
      'Procedimentos ativos ordenados por criação, do mais antigo ao mais novo.',
    type: [ProcedimentoPublicoResponseDto.Output],
  })
  @ApiNotFoundResponse({ description: 'Salão não encontrado.' })
  async listar(@TenantFromHost() tenant: TenantContext) {
    return this.mapearCatalogo(tenant.salaoId);
  }

  private async mapearCatalogo(salaoId: string) {
    const procedimentos = await this.procedimentoService.listarAtivos(salaoId);

    const apiPublicUrl = this.config.get('API_PUBLIC_URL', { infer: true });

    return procedimentos.map((procedimento) =>
      toProcedimentoPublicoResponse({ procedimento, apiPublicUrl }),
    );
  }

  @Get('saloes/:salaoId/procedimentos/:procedimentoId/imagem')
  @Public()
  // O catálogo pede todas as fotos de uma vez, e celulares no Wi-Fi do salão
  // dividem o mesmo IP.
  @SkipThrottle()
  @ApiOperation({ summary: 'Obtém a imagem pública de um procedimento' })
  @ApiProduces('image/jpeg', 'image/png', 'image/webp')
  @ApiOkResponse({ description: 'Imagem do procedimento.' })
  @ApiNotFoundResponse({
    description: 'Imagem do procedimento não encontrada.',
  })
  async obterImagem(
    @Param('salaoId', new ParseUUIDPipe()) salaoId: string,
    @Param('procedimentoId', new ParseUUIDPipe()) procedimentoId: string,
    @Res({ passthrough: true }) resposta: Response,
  ): Promise<StreamableFile> {
    const { arquivo, objeto } =
      await this.procedimentoService.obterImagemPublica({
        id: procedimentoId,
        salaoId,
      });

    // A URL muda quando a foto muda, então o cache é seguro. Só depois de achar
    // a foto: antes disso, uma falha ficaria guardada no celular por dias.
    resposta.setHeader('Cache-Control', 'public, max-age=604800');

    return new StreamableFile(objeto.body, {
      length: objeto.contentLength,
      type: objeto.contentType ?? arquivo.mime_type,
    });
  }
}
