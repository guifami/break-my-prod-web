import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import {
  ApplicationConfig,
  LOCALE_ID,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { ApiConfig } from './infrastructure/api-config';
import { HttpIncidentGateway } from './infrastructure/http-incident-gateway';
import { JsonRecordedIncidents } from './infrastructure/json-recorded-incidents';
import { IncidentGateway, RecordedIncidents } from './ports/incident-gateway';

registerLocaleData(localePt);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(),
    provideAppInitializer(() => inject(ApiConfig).load()),
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    { provide: IncidentGateway, useClass: HttpIncidentGateway },
    { provide: RecordedIncidents, useClass: JsonRecordedIncidents },
  ],
};
