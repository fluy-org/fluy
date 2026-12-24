import { environment as local } from './environment.local';

// Push só funciona com o service worker ligado, e o `ng serve` não o serve.
export const environment = { ...local, serviceWorker: true };
