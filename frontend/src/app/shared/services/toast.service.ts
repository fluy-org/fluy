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
