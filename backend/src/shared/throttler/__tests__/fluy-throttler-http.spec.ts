import { Controller, Get, Post, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Throttle, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import type { App } from 'supertest/types';
import { FluyThrottlerGuard } from '@/shared/throttler/fluy-throttler.guard';

@Controller()
class RotasDeTesteController {
  @Get('horarios')
  horarios() {
    return 'ok';
  }

  @Post('identificacao')
  @Throttle({
    identificacao_ip: { limit: 5, ttl: 60_000 },
    identificacao_whatsapp: { limit: 3, ttl: 60_000 },
  })
  identificar() {
    return 'ok';
  }
}

describe('FluyThrottlerGuard nas rotas HTTP', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const modulo = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot({
          throttlers: [
            { name: 'default', ttl: 60_000, limit: 10 },
            { name: 'identificacao_ip', ttl: 60_000, limit: 5 },
            { name: 'identificacao_whatsapp', ttl: 60_000, limit: 3 },
          ],
        }),
      ],
      controllers: [RotasDeTesteController],
      providers: [{ provide: APP_GUARD, useClass: FluyThrottlerGuard }],
    }).compile();
    app = modulo.createNestApplication();
    await app.init();
  });

  afterEach(() => app.close());

  it('aplica somente o limite padrão às rotas comuns', async () => {
    for (let tentativa = 1; tentativa <= 10; tentativa++) {
      await request(app.getHttpServer()).get('/horarios').expect(200);
    }
    await request(app.getHttpServer()).get('/horarios').expect(429);
  });

  it('limita a identificação pelo WhatsApp mesmo com formatos diferentes', async () => {
    const formatos = ['11999990000', '(11) 99999-0000', '+5511999990000'];
    for (const whatsapp of formatos) {
      await request(app.getHttpServer())
        .post('/identificacao')
        .send({ whatsapp })
        .expect(201);
    }
    const resposta = await request(app.getHttpServer())
      .post('/identificacao')
      .send({ whatsapp: '11 99999 0000' })
      .expect(429);

    const { message } = resposta.body as { message: string };

    expect(message).toContain('tentativas de identificação');
  });

  it('limita a identificação por IP com números diferentes', async () => {
    for (let numero = 1; numero <= 5; numero++) {
      await request(app.getHttpServer())
        .post('/identificacao')
        .send({ whatsapp: `1199999000${numero}` })
        .expect(201);
    }
    await request(app.getHttpServer())
      .post('/identificacao')
      .send({ whatsapp: '11999990009' })
      .expect(429);
  });
});
