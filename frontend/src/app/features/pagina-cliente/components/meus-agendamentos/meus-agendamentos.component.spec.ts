import { TestBed } from '@angular/core/testing';
import { MeusAgendamentosComponent } from './meus-agendamentos.component';

describe('MeusAgendamentosComponent: referências', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [MeusAgendamentosComponent] })
      .overrideComponent(MeusAgendamentosComponent, { set: { template: '', imports: [] } })
      .compileComponents();
  });

  it('preserva a seleção sem reexecutar a limpeza e libera URLs ao destruir', () => {
    const revogar = spyOn(URL, 'revokeObjectURL');
    const fixture = TestBed.createComponent(MeusAgendamentosComponent);
    fixture.componentRef.setInput('agendamentos', []);
    fixture.componentRef.setInput('fusoHorario', 'America/Sao_Paulo');
    fixture.detectChanges();
    const selecionada = { arquivo: new File(['imagem'], 'foto.png'), url: 'blob:teste' };
    fixture.componentInstance.novasReferencias.set([selecionada]);
    fixture.detectChanges();
    expect(fixture.componentInstance.novasReferencias()).toEqual([selecionada]);
    expect(revogar).not.toHaveBeenCalled();
    fixture.destroy();
    expect(revogar).toHaveBeenCalledWith('blob:teste');
  });

  it('preserva arquivos após falha e limpa após envio bem-sucedido', () => {
    spyOn(URL, 'revokeObjectURL');
    const fixture = TestBed.createComponent(MeusAgendamentosComponent);
    fixture.componentRef.setInput('agendamentos', []);
    fixture.componentRef.setInput('fusoHorario', 'America/Sao_Paulo');
    fixture.detectChanges();
    fixture.componentInstance.novasReferencias.set([{ arquivo: new File([], 'foto.png'), url: 'blob:teste' }]);
    fixture.componentRef.setInput('enviandoReferencias', true);
    fixture.detectChanges();
    fixture.componentRef.setInput('erroReferencias', 'Falha no envio.');
    fixture.componentRef.setInput('enviandoReferencias', false);
    fixture.detectChanges();
    expect(fixture.componentInstance.novasReferencias().length).toBe(1);
    fixture.componentRef.setInput('erroReferencias', null);
    fixture.componentRef.setInput('enviandoReferencias', true);
    fixture.detectChanges();
    fixture.componentRef.setInput('enviandoReferencias', false);
    fixture.detectChanges();
    expect(fixture.componentInstance.novasReferencias()).toEqual([]);
    fixture.destroy();
  });
});
