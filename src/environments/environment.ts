export const environment = {
  production: false,
  openF1BaseUrl: '/api', // proxied to https://openf1.org
  quota: {
    maxRequests: 1000,
    timeWindowMs: 60 * 60 * 1000
  },
  polling: {
    leaderboardMs: 10000,
    pitStopsMs: 30000,
    strategiesMs: 30000,
    driversMs: 60000
  }
};
