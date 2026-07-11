import { Component, OnInit, OnDestroy } from '@angular/core';
import { Observable, of, interval, Subscription, combineLatest } from 'rxjs';
import { map, startWith } from 'rxjs/operators';
import { F1ApiService } from '../../services/f1-api.service';
import { RateLimitService, QuotaState } from '../../services/rate-limit.service';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit, OnDestroy {
  leaderboard$!: Observable<any[] | null>;
  pitstops$!: Observable<any[] | null>;
  strategies$!: Observable<any[] | null>;
  drivers$!: Observable<any[] | null>;
  quota$!: Observable<QuotaState>;
  countdown$!: Observable<number>;

  // ag-Grid column definitions
  leaderboardColDefs = [
    { field: 'position', headerName: 'Pos', width: 80, sort: 'asc' },
    { headerName: 'Driver', valueGetter: (params: any) => params.data?.driver ?? ('#' + (params.data?.driver_number || '')) , flex: 1 },
    { field: 'team', headerName: 'Team', valueGetter: (params: any) => params.data?.team_name || params.data?.team || '' , flex: 1 },
    { field: 'lap', headerName: 'Lap', width: 90 },
    { field: 'time', headerName: 'Time / Gap', flex: 1 }
  ];

  pitstopColDefs = [
    { headerName: 'Driver', valueGetter: (params: any) => params.data?.driver ?? ('#' + (params.data?.driver_number || '')) , flex: 1 },
    { field: 'lap', headerName: 'Lap', width: 90 },
    { field: 'lane_duration', headerName: 'Lane (s)', width: 120 },
    { field: 'stop_duration', headerName: 'Stop (s)', width: 120 },
    { field: 'date', headerName: 'Timestamp', flex: 1 }
  ];

  // chart observable for tyre strategies
  tyreChart$!: Observable<{ labels: string[]; datasets: any[] } | null>;

  private subs: Subscription[] = [];

  constructor(
    private f1: F1ApiService,
    private quota: RateLimitService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.leaderboard$ = this.f1.getLeaderboard();
    this.pitstops$ = this.f1.getPitStops();
    this.strategies$ = this.f1.getTyreStrategies();
    this.drivers$ = this.f1.getDrivers();

    this.quota$ = this.quota.quota$;

    // countdown: emit seconds left when suspended, else 0
    this.countdown$ = this.quota$.pipe(
      map(q => {
        if (!q.suspended || !q.resumeAt) return 0;
        return Math.max(0, Math.ceil((q.resumeAt - Date.now()) / 1000));
      })
    );

    // show snackbars when suspension state changes
    const snackSub = this.quota$.pipe(startWith(this.quota)).subscribe(q => {
      if (q.suspended) {
        const seconds = Math.max(0, Math.ceil((q.resumeAt! - Date.now()) / 1000));
        this.snackBar.open(`Request quota reached — polling paused. Resuming in ${seconds}s`, 'OK', { duration: 8000 });
      } else {
        // If resumed recently, show a short snackbar
        this.snackBar.open('Polling resumed — quota window reset.', undefined, { duration: 4000 });
      }
    });
    this.subs.push(snackSub);

    // Prepare tyre chart data: group stints by compound and count
    this.tyreChart$ = this.strategies$.pipe(
      map(stints => {
        if (!stints) return null;
        const counts: Record<string, number> = {};
        for (const s of stints) {
          const c = (s.compound || s.tyre || 'UNKNOWN').toString();
          counts[c] = (counts[c] || 0) + 1;
        }
        const labels = Object.keys(counts);
        const data = labels.map(l => counts[l]);
        const backgroundColor = labels.map((_, i) => this.pickColor(i));
        return { labels, datasets: [{ data, backgroundColor }] };
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }

  private pickColor(index: number) {
    const palette = ['#3366CC', '#DC3912', '#FF9900', '#109618', '#990099', '#0099C6', '#DD4477'];
    return palette[index % palette.length];
  }
}
