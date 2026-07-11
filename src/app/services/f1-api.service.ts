import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { RateLimitService } from './rate-limit.service';
import { Observable, interval, startWith, switchMap, of, catchError, shareReplay } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class F1ApiService {
  private base = environment.openF1BaseUrl;

  constructor(private http: HttpClient, private quota: RateLimitService) {
    this.quota.configure(environment.quota.maxRequests, environment.quota.timeWindowMs);
  }

  private safeGet<T>(path: string): Observable<T | null> {
    if (!this.quota.canRequest()) {
      return of(null);
    }
    return this.http.get<T>(`${this.base}${path}`).pipe(
      switchMap((res: T) => {
        this.quota.noteRequest();
        return of(res);
      }),
      catchError(err => {
        console.error('API error', err);
        return of(null);
      })
    );
  }

  private poll<T>(path: string, ms: number) {
    return interval(ms).pipe(
      startWith(0),
      switchMap(() => this.safeGet<T>(path)),
      shareReplay({ bufferSize: 1, refCount: true })
    );
  }

  getLeaderboard() {
    // best-guess endpoint; will adapt after probing openf1
    return this.poll<any>('/session/leaderboard', environment.polling.leaderboardMs);
  }

  getPitStops() {
    return this.poll<any>('/session/pitstops', environment.polling.pitStopsMs);
  }

  getTyreStrategies() {
    return this.poll<any>('/session/strategies/tyres', environment.polling.strategiesMs);
  }

  getDrivers() {
    return this.poll<any>('/drivers', environment.polling.driversMs);
  }
}
