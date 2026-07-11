import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { RateLimitService } from './rate-limit.service';
import { Observable, interval, startWith, switchMap, of, catchError, shareReplay, map } from 'rxjs';

interface DriverDoc {
  driver_number: number;
  given_name?: string;
  family_name?: string;
  driver_name?: string; // normalized
  team_name?: string;
}

@Injectable({ providedIn: 'root' })
export class F1ApiService {
  private base = environment.openF1BaseUrl;

  // shared drivers observable (map: driver_number -> display name)
  private drivers$ = this.poll<any>('/v1/drivers?session_key=latest', environment.polling.driversMs).pipe(
    map(list => {
      if (!Array.isArray(list)) return new Map<number, string>();
      const m = new Map<number, string>();
      for (const d of list) {
        const num = d.driver_number ?? d.number ?? d.id;
        const name = d.driver_name ?? (d.given_name && d.family_name ? `${d.given_name} ${d.family_name}` : (d.short_name || d.display_name || null));
        if (num != null) m.set(Number(num), name || `#${num}`);
      }
      return m;
    }),
    shareReplay({ bufferSize: 1, refCount: true })
  );

  constructor(private http: HttpClient, private quota: RateLimitService) {
    this.quota.configure(environment.quota.maxRequests, environment.quota.timeWindowMs);
  }

  // safe GET that respects the client-side quota; returns null on suspended or error
  private safeGet<T>(path: string, params?: HttpParams): Observable<T | null> {
    if (!this.quota.canRequest()) {
      return of(null);
    }
    const url = `${this.base}${path}`;
    return this.http.get<T>(url, { params }).pipe(
      map(res => {
        // record usage on successful response
        this.quota.noteRequest();
        return res;
      }),
      catchError(err => {
        console.error('OpenF1 API error', err);
        return of(null);
      })
    );
  }

  // generic poll helper that calls a full path (including /v1) and returns raw body or null
  private poll<T>(path: string, ms: number): Observable<T | null> {
    return interval(ms).pipe(
      startWith(0),
      switchMap(() => this.safeGet<T>(path)),
      shareReplay({ bufferSize: 1, refCount: true })
    );
  }

  // Leaderboard: use real-time positions collection. We ask for the latest session by default.
  // Normalized output: { position, driver_number, driver, timestamp }
  getLeaderboard(sessionKey = 'latest'): Observable<Array<any> | null> {
    const path = `/v1/position?session_key=${encodeURIComponent(sessionKey)}`;
    // combine positions with drivers map to include driver display name
    const positions$ = this.poll<any>(path, environment.polling.leaderboardMs);

    return positions$.pipe(
      switchMap(posList => {
        if (!posList) return of(null);
        return this.drivers$.pipe(
          map(driverMap => {
            if (!Array.isArray(posList)) return posList; // defensive
            return posList.map((p: any) => ({
              position: p.position ?? p.pos ?? null,
              driver_number: p.driver_number ?? p.number ?? null,
              driver: driverMap?.get(Number(p.driver_number)) ?? driverMap?.get(Number(p.number)) ?? (p.driver_name || p.driver || null),
              lap: p.lap ?? p.lap_number ?? null,
              time: p.duration ?? p.time ?? p.gap_to_leader ?? null,
              raw: p
            }));
          })
        );
      })
    );
  }

  // Pit stops: collection name 'pit' in the ingestion code
  // Normalized: { driver_number, driver, lap, lane_duration, stop_duration, date }
  getPitStops(sessionKey = 'latest'): Observable<Array<any> | null> {
    const path = `/v1/pit?session_key=${encodeURIComponent(sessionKey)}`;
    const pits$ = this.poll<any>(path, environment.polling.pitStopsMs);

    return pits$.pipe(
      switchMap(pitList => {
        if (!pitList) return of(null);
        return this.drivers$.pipe(
          map(driverMap => {
            if (!Array.isArray(pitList)) return pitList;
            return pitList.map((p: any) => ({
              driver_number: p.driver_number ?? p.driver ?? null,
              driver: driverMap?.get(Number(p.driver_number ?? p.driver)) ?? null,
              lap: p.lap_number ?? p.lap ?? p.lapNumber ?? null,
              lane_duration: p.lane_duration ?? p.pit_duration ?? p.laneDuration ?? null,
              stop_duration: p.stop_duration ?? p.pit_stop_time ?? p.stopDuration ?? null,
              date: p.date ?? p.timestamp ?? null,
              raw: p
            }));
          })
        );
      })
    );
  }

  // Tyre strategies / stints: collection 'stints'
  // Normalized: array of stints { driver_number, driver, compound, lap_start, lap_end, tyre_age_at_start }
  getTyreStrategies(sessionKey = 'latest'): Observable<Array<any> | null> {
    const path = `/v1/stints?session_key=${encodeURIComponent(sessionKey)}`;
    const stints$ = this.poll<any>(path, environment.polling.strategiesMs);

    return stints$.pipe(
      switchMap(stintList => {
        if (!stintList) return of(null);
        return this.drivers$.pipe(
          map(driverMap => {
            if (!Array.isArray(stintList)) return stintList;
            return stintList.map((s: any) => ({
              driver_number: s.driver_number ?? null,
              driver: driverMap?.get(Number(s.driver_number)) ?? null,
              compound: s.compound ?? s.tyre ?? null,
              lap_start: s.lap_start ?? s.lapStart ?? null,
              lap_end: s.lap_end ?? s.lapEnd ?? null,
              tyre_age_at_start: s.tyre_age_at_start ?? s.tyre_age ?? null,
              stint_number: s.stint_number ?? null,
              raw: s
            }));
          })
        );
      })
    );
  }

  // Expose raw drivers list if needed
  getDrivers(sessionKey = 'latest') {
    const path = `/v1/drivers?session_key=${encodeURIComponent(sessionKey)}`;
    return this.poll<Array<DriverDoc>>(path, environment.polling.driversMs);
  }
}
