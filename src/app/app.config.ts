import {ApplicationConfig, inject, provideAppInitializer, provideZoneChangeDetection} from '@angular/core';
import {provideRouter, withComponentInputBinding, withHashLocation, withNavigationErrorHandler, withRouterConfig} from '@angular/router';
import {reloadOnChunkLoadError} from './chunk-load-error.handler';
import '../app/shared/chart.config';

import { routes } from './app.routes';
import { provideFirebaseApp, initializeApp } from '@angular/fire/app';
import { getFirestore, provideFirestore } from '@angular/fire/firestore';
import {environment} from '../environments/environment';
import {DatePipe} from '@angular/common';
import {provideAuth, getAuth, Auth} from '@angular/fire/auth';
import {PopupsService} from 'ui';
import {provideHttpClient, withInterceptors, withInterceptorsFromDi} from '@angular/common/http';
import {authInterceptor} from './auth.interceptor';
import {provideNativeDateAdapter} from '@angular/material/core';
import {InstallAppService} from './install-app/install-app.service';

export const appConfig: ApplicationConfig = {
  providers: [
    PopupsService,
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withHashLocation(),
      withRouterConfig({
        onSameUrlNavigation: 'reload'
      }),
      withNavigationErrorHandler(reloadOnChunkLoadError),
    ),
    provideFirebaseApp(() => initializeApp(environment.firebase)),
    provideFirestore(() => getFirestore()),
    provideAuth(() => getAuth()),
    provideAppInitializer(() => inject(Auth).authStateReady()),
    provideAppInitializer(() => { inject(InstallAppService); }), // listen for the install prompt from the start
    provideHttpClient(withInterceptorsFromDi(), withInterceptors([authInterceptor])),
    DatePipe,
    provideNativeDateAdapter(),
  ]
};
