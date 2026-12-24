import { Routes } from '@angular/router';
import { alteracoesNaoSalvasGuard } from '@app/core/guards/alteracoes-nao-salvas.guard';

export const AUTHENTICATED_ROUTES: Routes = [
  // A rota vazia dentro do painel redireciona para o dashboard/agenda.
  { path: '', redirectTo: 'agenda', pathMatch: 'full' },
  {
    path: 'primeiros-passos',
    loadComponent: () =>
      import(
        '@app/features/salao/primeiros-passos/pages/primeiros-passos/primeiros-passos.page'
      ).then((m) => m.PrimeirosPassosPage),
  },
  {
    path: 'revisao',
    loadComponent: () =>
      import(
        '@app/features/salao/primeiros-passos/pages/revisao/revisao.page'
      ).then((m) => m.RevisaoPage),
  },
  {
    path: 'agenda',
    loadChildren: () =>
      import('@app/features/salao/agenda/agenda.routes').then(
        (m) => m.AGENDA_ROUTES,
      ),
  },
  // Como filha de /painel, a pagina herda o layout autenticado e o authGuard.
  {
    path: 'procedimentos',
    loadComponent: () =>
      import(
        '@app/features/salao/procedimentos/pages/procedimentos/procedimentos.page'
      ).then((m) => m.ProcedimentosPage),
  },
  {
    path: 'clientes',
    loadChildren: () =>
      import('@app/features/salao/clientes/clientes.routes').then(
        (m) => m.CLIENTES_ROUTES,
      ),
  },
  {
    path: 'faturamento',
    loadChildren: () =>
      import('@app/features/salao/faturamento/faturamento.routes').then(
        (m) => m.FATURAMENTO_ROUTES,
      ),
  },
  {
    // Separada da agenda: o fluxo 12 não mistura atendimento com to-do interno.
    path: 'lembretes',
    loadChildren: () =>
      import('@app/features/salao/lembretes/lembretes.routes').then(
        (m) => m.LEMBRETES_ROUTES,
      ),
  },
  {
    // Separada da configuracao: aqui cada escolha salva na hora.
    path: 'notificacoes',
    loadComponent: () =>
      import(
        '@app/features/salao/notificacoes-celular/pages/notificacoes-celular/notificacoes-celular.page'
      ).then((m) => m.NotificacoesCelularPage),
  },
  {
    // A configuracao pertence ao painel e reutiliza o layout autenticado.
    path: 'configuracao',
    canDeactivate: [alteracoesNaoSalvasGuard],
    loadComponent: () =>
      import(
        '@app/features/salao/configuracao/pages/configuracao/configuracao.page'
      ).then((m) => m.ConfiguracaoPage),
  },
  {
    // A disponibilidade contem dados privados e reutiliza o layout autenticado.
    path: 'disponibilidade',
    canDeactivate: [alteracoesNaoSalvasGuard],
    loadComponent: () =>
      import(
        '@app/features/salao/disponibilidade/pages/disponibilidade/disponibilidade.page'
      ).then((m) => m.DisponibilidadePage),
  },
  { path: '**', redirectTo: 'agenda' },
];
