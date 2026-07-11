import { Component, OnInit } from '@angular/core';
import { Observable, of, interval, startWith, switchMap, map } from 'rxjs';
import { F1ApiService } from '../../services/f1-api.service';
import { RateLimitService, QuotaState } from '../../services/rate-limit.service';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit {
  leaderboard$!: Observable<any>;
  pitstops$!: Observable<any>;
  strategies$!: Observable<any>;
  drivers$!: Observable<any>;
  quota$!: Observable<QuotaState>;
  countdown$!: Observable<number>;

  columnDefs = [
    { field: 'position', headerName: 'Pos', width: 80 },
    { field: 'driver', headerName: 'Driver' },
    { field: 'team', headerName: 'Team' },
    { field: 'time', headerName: 'Time / Gap' },
    { field: 'lap', headerName: 'Lap' }
  ];

  constructor(private f1: F1ApiService, private quota: RateLimitService) {}

  ngOnInit(): void {
    this.leaderboard$ = this.f1.getLeaderboard();
    this.pitstops$ = this.f1.getPitStops();
    this.strategies$ = this.f1.getTyreStrategies();
    this.drivers$ = this.f1.getDrivers();

    this.quota$ = this.quota.quota$;

    this.countdown$ = this.quota$.pipe(
      switchMap(q => {
        if (!q.suspended || !q.resumeAt) { return of(0); }
        return interval(1000).pipe(
          startWith(0),
          map(i => Math.max(0, Math.ceil((q.resumeAt! - Date.now() - i * 1000) / 1000)))
        );
      })
    );
  }
}
