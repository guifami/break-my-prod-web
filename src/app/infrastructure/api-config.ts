import { Injectable } from '@angular/core';

/** Read when the page opens, so the same build works in any environment. */
@Injectable({ providedIn: 'root' })
export class ApiConfig {
  private values = { apiUrl: '', repositoryUrl: '' };

  async load(): Promise<void> {
    const response = await fetch('config.json');
    this.values = { ...this.values, ...(await response.json()) };
  }

  get apiUrl(): string {
    return this.values.apiUrl.replace(/\/+$/, '');
  }

  /** Empty when there is no public repository to show. */
  get repositoryUrl(): string {
    return this.values.repositoryUrl;
  }
}
