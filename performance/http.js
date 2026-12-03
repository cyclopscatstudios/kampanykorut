import { check, sleep } from "k6";
import http from "k6/http";

const baseUrl = (__ENV.BASE_URL || "https://kampanykorut.hu").replace(
  /\/+$/,
  "",
);
// A threshold registers each tagged submetric in the k6 summary.
const latencyThreshold =
  __ENV.REPORT_LATENCY_ONLY === "true" ? "p(95)>=0" : "p(95)<1500";

export const options = {
  vus: 1,
  iterations: 5,
  thresholds: {
    checks: ["rate==1"],
    http_req_failed: ["rate==0"],
    "http_req_duration{name:homepage}": [latencyThreshold],
    "http_req_duration{name:campaign_catalog}": [latencyThreshold],
  },
};

export default function () {
  const homepage = http.get(`${baseUrl}/`, {
    tags: { name: "homepage" },
    timeout: "10s",
  });
  check(homepage, {
    "homepage returns 200": (response) => response.status === 200,
    "homepage contains the app root": (response) =>
      response.body?.includes('id="root"') === true,
  });

  const catalog = http.get(`${baseUrl}/assets/jsons/campaigns.json`, {
    tags: { name: "campaign_catalog" },
    timeout: "10s",
  });
  check(catalog, {
    "catalog returns 200": (response) => response.status === 200,
    "catalog contains campaigns": (response) => {
      try {
        const campaigns = response.json();
        return Array.isArray(campaigns) && campaigns.length > 0;
      } catch {
        return false;
      }
    },
  });

  sleep(1);
}
