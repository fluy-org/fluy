import { inject, Injectable } from '@angular/core';
import { ToastController } from '@ionic/angular/standalone';

type AcaoToast = {
  texto: string;
  aoClicar: () => void | Promise<unknown>;
};

type OpcoesToastSucesso = {
  mensagem: string;
  acao?: AcaoToast;
  aposDispensar?: () => void | Promise<unknown>;
};

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly toastController = inject(ToastController);

  async sucesso(entrada: string | OpcoesToastSucesso): Promise<void> {
    const opcoes =
      typeof entrada === 'string' ? { mensagem: entrada } : entrada;

    await this.exibir({
      mensagem: opcoes.mensagem,
      color: 'success',
      acao: opcoes.acao,
      aposDispensar: opcoes.aposDispensar,
    });
  }

  async erro(mensagem: string): Promise<void> {
    await this.exibir({ mensagem, color: 'danger' });
  }

  async info(mensagem: string): Promise<void> {
    await this.exibir({ mensagem, color: 'primary' });
  }

  async sucessoComDesfazer({
    mensagem,
    aoDesfazer,
  }: {
    mensagem: string;
    aoDesfazer: () => void | Promise<void>;
  }): Promise<void> {
    await this.sucesso({
      mensagem,
      acao: {
        texto: 'Desfazer',
        aoClicar: aoDesfazer,
      },
    });
  }

  private async exibir({
    mensagem,
    color,
    acao,
    aposDispensar,
  }: {
    mensagem: string;
    color: 'success' | 'danger' | 'primary';
    acao?: AcaoToast;
    aposDispensar?: () => void | Promise<unknown>;
  }): Promise<void> {
    const toast = await this.toastController.create({
      message: mensagem,
      duration: acao ? 5000 : 3000,
      position: 'top',
      color,
      ...(acao
        ? {
            buttons: [
              {
                text: acao.texto,
                handler: () => {
                  void acao.aoClicar();
                },
              },
            ],
          }
        : {}),
    });

    if (aposDispensar) {
      void toast.onDidDismiss().then(() => aposDispensar());
    }

    await toast.present();
  }
}
