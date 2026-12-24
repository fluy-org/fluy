import {
  ativarAparelhoNotificacaoSchema,
  identificarAparelhoNotificacaoSchema,
} from '@fluy/schema';

describe('endereço do aparelho', () => {
  const aceita = (endereco: string) =>
    identificarAparelhoNotificacaoSchema.safeParse({ endereco }).success;

  it.each([
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://web.push.apple.com/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://db5p.notify.windows.com/w/?token=abc',
  ])('aceita o serviço de push conhecido %s', (endereco) => {
    expect(aceita(endereco)).toBe(true);
  });

  it.each([
    ['host desconhecido', 'https://exemplo.com/abc'],
    ['rede interna', 'https://169.254.169.254/latest/meta-data'],
    ['localhost', 'https://localhost/abc'],
    ['host permitido como prefixo', 'https://fcm.googleapis.com.exemplo.com/a'],
    ['sufixo sem ponto', 'https://falsonotify.windows.com/a'],
    ['host permitido só no caminho', 'https://exemplo.com/fcm.googleapis.com'],
    ['HTTP', 'http://fcm.googleapis.com/abc'],
    ['outra porta', 'https://fcm.googleapis.com:8443/abc'],
    ['credenciais', 'https://usuario:senha@fcm.googleapis.com/abc'],
    ['host disfarçado de credencial', 'https://fcm.googleapis.com@exemplo.com'],
    ['barra invertida', 'https://exemplo.com\\@fcm.googleapis.com/abc'],
    ['texto solto', 'abc'],
    ['tamanho excessivo', `https://fcm.googleapis.com/${'a'.repeat(2048)}`],
  ])('recusa %s', (_caso, endereco) => {
    expect(aceita(endereco)).toBe(false);
  });

  it('valida o endereço e as chaves também na ativação', () => {
    const chaves = { p256dh: 'a'.repeat(87), auth: 'b'.repeat(22) };
    const endereco = 'https://fcm.googleapis.com/abc';
    const valida = (dados: unknown) =>
      ativarAparelhoNotificacaoSchema.safeParse(dados).success;

    expect(valida({ endereco, chaves })).toBe(true);
    expect(valida({ endereco: 'https://exemplo.com', chaves })).toBe(false);
    expect(valida({ endereco, chaves: { ...chaves, auth: 'x' } })).toBe(false);
    expect(valida({ endereco, chaves, salao_id: 'outro' })).toBe(false);
  });
});
