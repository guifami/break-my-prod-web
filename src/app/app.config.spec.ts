import { ApplicationInitStatus, LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { appConfig } from './app.config';
import { ApiConfig } from './infrastructure/api-config';
import { HttpIncidentGateway } from './infrastructure/http-incident-gateway';
import { IncidentGateway } from './ports/incident-gateway';

describe('appConfig', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads the API address before the page opens', async () => {
    const answer = { json: () => Promise.resolve({ apiUrl: 'https://api.example//' }) };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(answer));
    TestBed.configureTestingModule({ providers: appConfig.providers });

    await TestBed.inject(ApplicationInitStatus).donePromise;

    expect(fetch).toHaveBeenCalledWith('config.json');
    expect(TestBed.inject(ApiConfig).apiUrl).toBe('https://api.example');
    expect(TestBed.inject(ApiConfig).repositoryUrl).toBe('');
    expect(TestBed.inject(IncidentGateway)).toBeInstanceOf(HttpIncidentGateway);
    expect(TestBed.inject(LOCALE_ID)).toBe('pt-BR');
  });
});
