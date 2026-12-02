# Performance tests

Install the [Grafana k6 CLI](https://grafana.com/docs/k6/latest/set-up/install-k6/) and put it on your PATH. The browser test also needs a Chromium-based browser such as Chrome. The scripts use modules built into k6.

Run from the repository root:

```sh
yarn perf:http
yarn perf:browser
```

Both commands default to the live site at `https://kampanykorut.hu` and use one virtual user by default.

| Test    | What it measures                                                                     | Initial pass criteria                                                                          |
| ------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| HTTP    | Five visits to the homepage and campaign catalog, with one second between iterations | All responses pass their content and status checks. HTTP p95 is under 1.5 s for each endpoint. |
| Browser | Three fresh Chromium visits from the landing page to the main menu                   | All visits reach the New Game button. Click-to-menu p95 is under 3 s and LCP p75 is under 4 s. |

k6 exits with a nonzero status on a threshold failure. The default runs are small smoke tests. Compare performance trends across repeated runs from the same environment.

Use an explicit `BASE_URL` to check a local build or staging deployment. For local browser checks, start the app with `yarn kampanykorut:landing`.

```sh
yarn perf:http -e BASE_URL=http://localhost:3000
yarn perf:browser -e BASE_URL=http://localhost:3000
yarn perf:http -e BASE_URL=https://staging.example.com --vus 5 --iterations 100
```

Use staging for higher concurrency and keep browser runs small for frontend measurements.

## Release smoke test

The [release workflow](../.github/workflows/release.yml) runs the HTTP smoke test after a successful Kampánykörút production deploy. HTTP failures or failed content checks fail the job. The workflow sets `REPORT_LATENCY_ONLY=true` to report each endpoint's p95 without enforcing the local 1.5 s limit.
