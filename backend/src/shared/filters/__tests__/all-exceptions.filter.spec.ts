import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  type ArgumentsHost,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { PinoLogger } from 'nestjs-pino';
import { ZodValidationException } from 'nestjs-zod';
import { z } from 'zod';
import { AllExceptionsFilter } from '@/shared/filters/all-exceptions.filter';

describe('AllExceptionsFilter', () => {
  const logger = {
    setContext: jest.fn(),
    error: jest.fn(),
  } as unknown as PinoLogger;
  const filter = new AllExceptionsFilter(logger);

  beforeEach(() => jest.clearAllMocks());

  it('mantém o envelope e propaga o request id', () => {
    const { host, status, json } = criarContexto({
      id: 'meu-request-id-customizado',
    });

    filter.catch(new NotFoundException('Recurso não encontrado'), host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith({
      statusCode: 404,
      error: 'Not Found',
      messages: ['Recurso não encontrado'],
      requestId: 'meu-request-id-customizado',
    });
  });

  it('normaliza uma mensagem HTTP em array', () => {
    const { host, json } = criarContexto();

    filter.catch(new BadRequestException('Entrada inválida'), host);

    expect(json).toHaveBeenCalledWith({
      statusCode: 400,
      error: 'Bad Request',
      messages: ['Entrada inválida'],
    });
  });

  it('mapeia todas as issues do Zod sem prefixo técnico do campo', () => {
    const resultado = z
      .object({
        name: z.string().trim().min(1, 'Nome obrigatório'),
        cover_ref: z.string().max(10, 'Referência muito longa'),
      })
      .strict()
      .safeParse({
        name: '   ',
        cover_ref: 'x'.repeat(20),
        campo_hackeado: true,
      });

    expect(resultado.success).toBe(false);
    if (resultado.success) return;

    const { host, json } = criarContexto();
    filter.catch(new ZodValidationException(resultado.error), host);

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        error: 'Bad Request',
        messages: expect.arrayContaining([
          'Nome obrigatório',
          'Referência muito longa',
        ]),
      }),
    );
    const messages = (json.mock.calls[0]?.[0] as { messages: string[] })
      .messages;
    expect(messages.every((message) => !message.startsWith('name:'))).toBe(
      true,
    );
    expect(
      messages.every((message) => !message.startsWith('cover_ref:')),
    ).toBe(true);
  });

  it('devolve mensagem padrão amigável em erro 500', () => {
    const { host, status, json } = criarContexto();

    filter.catch(new Error('Falha de conexão com o banco'), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      statusCode: 500,
      error: 'Internal Server Error',
      messages: [
        'Algo deu errado do nosso lado. Tente novamente em instantes.',
      ],
    });
    expect(logger.error).toHaveBeenCalled();
  });

  it('não registra respostas esperadas de cliente como erro interno', () => {
    const { host } = criarContexto();

    filter.catch(new BadRequestException('Entrada inválida'), host);

    expect(logger.error).not.toHaveBeenCalled();
  });

  it('preserva metadados de cliente em exceções HTTP quando informados', () => {
    const { host, status, json } = criarContexto();
    const clienteId = '11111111-1111-4111-8111-111111111111';

    filter.catch(
      new ConflictException({
        message: 'Já existe uma cliente com este WhatsApp.',
        cliente: { id: clienteId, status: 'inativa' },
      }),
      host,
    );

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({
      statusCode: 409,
      error: 'Conflict',
      messages: ['Já existe uma cliente com este WhatsApp.'],
      cliente: { id: clienteId, status: 'inativa' },
    });
  });
});

function criarContexto(requestOverrides: Partial<Request> = {}): {
  host: ArgumentsHost;
  status: jest.Mock;
  json: jest.Mock;
} {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const response = { status, json } as unknown as Response;
  const request = {
    method: 'GET',
    url: '/recurso',
    ...requestOverrides,
  } as Request;

  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as ArgumentsHost;

  return { host, status, json };
}
