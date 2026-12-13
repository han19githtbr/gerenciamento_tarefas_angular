import { enableProdMode } from '@angular/core';
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';

import { AppModule } from './app/app.module';
import { environment } from './environments/environment';

if (environment.production) {
  enableProdMode();
}

platformBrowserDynamic().bootstrapModule(AppModule)
  .then(() => {
    // PWA: o service worker habilita instalação, modo offline e alertas push.
    if (environment.production && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(err =>
        console.error('Falha ao registrar o service worker', err));
    }
  })
  .catch(err => console.error(err));
