export const DESTINOS_MENU_PAINEL = [
  { rota: '/painel/agenda', nome: 'Agenda', icone: 'calendar-outline' },
  { rota: '/painel/agenda/novo', nome: 'Novo agendamento', icone: 'add-circle-outline' },
  { rota: '/painel/procedimentos', nome: 'Procedimentos', icone: 'cut-outline' },
  { rota: '/painel/clientes', nome: 'Clientes', icone: 'people-outline' },
  { rota: '/painel/lembretes', nome: 'Lembretes', icone: 'notifications-outline' },
  { rota: '/painel/faturamento', nome: 'Faturamento', icone: 'stats-chart-outline' },
  { rota: '/painel/disponibilidade', nome: 'Horários', icone: 'time-outline' },
  { rota: '/painel/notificacoes', nome: 'Notificações no celular', icone: 'phone-portrait-outline' },
  { rota: '/painel/revisao', nome: 'Revisão do salão', icone: 'checkmark-done-outline' },
  { rota: '/painel/primeiros-passos', nome: 'Primeiros passos', icone: 'flag-outline' },
  { rota: '/painel/configuracao', nome: 'Configurações', icone: 'settings-outline' },
] as const;

const ROTAS_DA_BARRA_INFERIOR: readonly string[] = [
  '/painel/agenda',
  '/painel/procedimentos',
  '/painel/clientes',
  '/painel/lembretes',
];

export const DESTINOS_GAVETA_PAINEL = DESTINOS_MENU_PAINEL.filter(
  ({ rota }) => !ROTAS_DA_BARRA_INFERIOR.includes(rota),
);
