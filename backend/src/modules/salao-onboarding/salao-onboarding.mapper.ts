import type { SalaoResponseDto } from '@fluy/schema';
import type { SalaoPersistido } from '@/modules/salao-onboarding/contracts';

export function toSalaoResponse(salao: SalaoPersistido): SalaoResponseDto {
  return {
    id: salao.id,
    nome: salao.nome,
    subdominio: salao.subdominio,
    contato_whatsapp: salao.contato_whatsapp,
    endereco: salao.endereco,
    cep: salao.cep,
    logradouro: salao.logradouro,
    numero: salao.numero,
    complemento: salao.complemento,
    bairro: salao.bairro,
    cidade: salao.cidade,
    uf: salao.uf,
    fuso_horario: salao.fuso_horario,
    criado_em: salao.criado_em.toISOString(),
  };
}
