import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, timer } from 'rxjs';

export interface QuotaState {
  used: number;
  max: number;
  windowStart: number;
  suspended: boolean;
  resumeAt?: number;
  msUntilResume?: number;
}

@Injectable({ providedIn: 'root' })
export class RateLimitService {
  private state$ = new BehaviorSubject<QuotaState>({
    used: 0,
    max: 1000,
    windowStart: Date.now(),
    suspended: false
  });

  private windowMs = 60 * 60 * 1000;

  configure(max: number, windowMs: number) {
    const s = this.state$.getValue();
    this.windowMs = windowMs;
    this.state$.next({ ...s, max, windowStart: Date.now(), used: 0, suspended: false });
  }

  get quota$(): Observable<QuotaState> {
    return this.state$.asObservable();
  }

  canRequest(): boolean {
    this.rollWindowIfNeeded();
    const s = this.state$.getValue();
    if (s.suspended) { return false; }
    return s.used < s.max;
  }

  noteRequest() {
    const s = this.state$.getValue();
    const used = s.used + 1;
    const next = { ...s, used };
    this.state$.next(next);
    if (used >= next.max) {
      this.enterSuspendedState();
    }
  }

  private rollWindowIfNeeded() {
    const s = this.state$.getValue();
    if (Date.now() - s.windowStart >= this.windowMs) {
      this.state$.next({ ...s, used: 0, windowStart: Date.now(), suspended: false, resumeAt: undefined, msUntilResume: undefined });
    }
  }

  private enterSuspendedState() {
    const s = this.state$.getValue();
    if (s.suspended) { return; }
    const resumeAt = s.windowStart + this.windowMs;
    const msUntilResume = Math.max(0, resumeAt - Date.now());
    this.state$.next({ ...s, suspended: true, resumeAt, msUntilResume });
    timer(msUntilResume).subscribe(() => {
      const cur = this.state$.getValue();
      this.state$.next({ ...cur, used: 0, windowStart: Date.now(), suspended: false, resumeAt: undefined, msUntilResume: undefined });
    });
  }
}
