# Pull Request: Angular dashboard scaffold

Title: feat: angular dashboard scaffold (Material, ag-Grid, charts) + Docker + rate-limited polling

Summary:
This branch (`angular/pitwall-live`) contains an initial Angular application scaffold for the Pit Wall Live dashboard. Key features committed:

- Angular 16 app scaffold
- UI: Angular Material (toolbar, cards, chips, snackbars)
- Data display: ag-Grid for Leaderboard and Pit Stops
- Charts: ng2-charts (Chart.js) for tyre/strategy visualizations
- Services:
  - RateLimitService: fixed-window quota enforcement (default: 1000 requests / 1 hour). Suspends polling when quota exhausted and resumes automatically when window resets.
  - F1ApiService: RxJS-based polling methods for leaderboard, pitstops, tyre strategies, and drivers. Uses RateLimitService to avoid exceeding quota.
- Docker: multi-stage Dockerfile and docker-compose.yml for minimal local deployment (serves via nginx on port 8080)
- proxy.conf.json to proxy /api to https://openf1.org for local dev to avoid CORS

Files of interest:
- src/app/services/rate-limit.service.ts
- src/app/services/f1-api.service.ts
- src/app/components/dashboard/*
- Dockerfile, docker-compose.yml, nginx.conf

What I will do next (after PR is created):
1. Probe the OpenF1 API (https://openf1.org) to confirm exact endpoint paths and examine sample payloads for leaderboard, pit stops, tyre strategies, and drivers.
2. Update `F1ApiService` to map to the exact endpoint paths and adapt UI templates to the real response shapes.
3. Run a local Docker build to ensure the image builds and the app is served correctly; fix any build/runtime issues and push fixes to this branch.
4. Optionally open a PR on GitHub from `angular/pitwall-live` to `main` (or you can open/modify the PR from the compare URL below).

Compare URL (open in browser to create PR):
https://github.com/BrendanSD3/Pit-wall-live/compare/main...angular/pitwall-live?expand=1

Notes / Request for you:
- I cannot create the GitHub Pull Request directly from this environment. Open the compare URL above and click "Create pull request"; use the PR title above or modify as you see fit.
- I cannot make external HTTP requests to openf1.org from this environment. To proceed with probing the API, I can either:
  1. Add a small probe script (scripts/probe-openf1.ts) to this branch that you can run locally (node) to fetch endpoints and save sample JSON; then push the results here or paste them so I can update mappings, OR
  2. You can paste sample JSON responses from the OpenF1 API here and I will adapt the mapping and UI accordingly.

If you prefer option 1 I will add the probe script and instructions and push it to this branch now. If you prefer to run the PR creation yourself, please create the PR and then tell me whether to (A) add the probe script or (B) await sample responses from you.
