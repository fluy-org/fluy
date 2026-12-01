import { inject, Injectable } from '@angular/core';
import { ToastController } from '@ionic/angular/standalone';

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly toastController = inject(ToastController);

  async sucesso(mensagem: string): Promise<void> {
    await this.exibir({ mensagem, color: 'success' });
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
    const toast = await this.toastController.create({
      message: mensagem,
      duration: 5000,
      position: 'top',
      color: 'success',
      buttons: [
        {
          text: 'Desfazer',
          handler: () => {
            void aoDesfazer();
          },
        },
      ],
    });

    await toast.present();
  }

  private async exibir({
    mensagem,
    color,
  }: {
    mensagem: string;
    color: 'success' | 'danger' | 'primary';
  }): Promise<void> {
    const toast = await this.toastController.create({
      message: mensagem,
      duration: 3000,
      position: 'top',
      color,
    });

    await toast.present();
  }
}
