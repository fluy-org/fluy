import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { formatarEnderecoSalao, type AtualizarSalaoDto } from '@fluy/schema';
import type {
  AtualizarSalaoPersistenciaInput,
  SalaoConsultado,
} from '@/modules/salao/contracts';
import { SalaoRepository } from '@/modules/salao/salao.repository';
import { ehViolacaoUnicidade } from '@/shared/database/postgres-error.utils';

const MENSAGEM_LINK_EM_USO = 'Este link já está em uso.';
const CONSTRAINTS_SUBDOMINIO = [
  'salao_subdominio_unique',
  'salao_subdominio_key',
] as const;

const CAMPOS_ENDERECO: Array<keyof AtualizarSalaoDto> = [
  'cep',
  'logradouro',
  'numero',
  'complemento',
  'bairro',
  'cidade',
  'uf',
];

@Injectable()
export class SalaoAtualizacaoService {
  constructor(private readonly salaoRepository: SalaoRepository) {}

  async atualizar({
    salaoId,
    dados,
  }: {
    salaoId: string;
    dados: AtualizarSalaoDto;
  }): Promise<SalaoConsultado> {
    const salaoAtual = await this.salaoRepository.buscarPorId(salaoId);

    if (!salaoAtual) {
      throw new NotFoundException('Salão não encontrado.');
    }

    if (dados.subdominio && dados.subdominio !== salaoAtual.subdominio) {
      const emUso = await this.salaoRepository.subdominioEmUsoPorOutro({
        subdominio: dados.subdominio,
        salaoId,
      });

      if (emUso) {
        throw new ConflictException(MENSAGEM_LINK_EM_USO);
      }
    }

    const dadosPersistencia = this.prepararPersistencia({ salaoAtual, dados });

    try {
      const atualizado = await this.salaoRepository.atualizar({
        salaoId,
        dados: dadosPersistencia,
      });

      if (!atualizado) {
        throw new NotFoundException('Salão não encontrado.');
      }

      return atualizado;
    } catch (error) {
      if (ehViolacaoUnicidade(error, CONSTRAINTS_SUBDOMINIO)) {
        throw new ConflictException(MENSAGEM_LINK_EM_USO);
      }

      throw error;
    }
  }

  private prepararPersistencia({
    salaoAtual,
    dados,
  }: {
    salaoAtual: SalaoConsultado;
    dados: AtualizarSalaoDto;
  }): AtualizarSalaoPersistenciaInput {
    const dadosPersistencia: AtualizarSalaoPersistenciaInput = { ...dados };

    if (dados.nome !== undefined) {
      dadosPersistencia.nome = dados.nome.trim();
    }
    if (dados.logradouro !== undefined) {
      dadosPersistencia.logradouro = dados.logradouro.trim();
    }
    if (dados.numero !== undefined) {
      dadosPersistencia.numero = dados.numero.trim();
    }
    if (dados.bairro !== undefined) {
      dadosPersistencia.bairro = dados.bairro.trim();
    }
    if (dados.cidade !== undefined) {
      dadosPersistencia.cidade = dados.cidade.trim();
    }
    if ('complemento' in dados) {
      dadosPersistencia.complemento = dados.complemento?.trim() || null;
    }

    const alterouEndereco = CAMPOS_ENDERECO.some((campo) => campo in dados);

    if (alterouEndereco) {
      const cep = dadosPersistencia.cep ?? salaoAtual.cep;
      const logradouro = dadosPersistencia.logradouro ?? salaoAtual.logradouro;
      const numero = dadosPersistencia.numero ?? salaoAtual.numero;
      const bairro = dadosPersistencia.bairro ?? salaoAtual.bairro;
      const cidade = dadosPersistencia.cidade ?? salaoAtual.cidade;
      const uf = dadosPersistencia.uf ?? salaoAtual.uf;

      if (!cep || !logradouro || !numero || !bairro || !cidade || !uf) {
        throw new BadRequestException(
          'Informe todos os campos obrigatórios do endereço (CEP, rua, número, bairro, cidade e UF).',
        );
      }

      dadosPersistencia.endereco = formatarEnderecoSalao({
        logradouro,
        numero,
        complemento:
          'complemento' in dados
            ? dadosPersistencia.complemento
            : salaoAtual.complemento,
        bairro,
        cidade,
        uf,
      });
    }

    return dadosPersistencia;
  }
}
