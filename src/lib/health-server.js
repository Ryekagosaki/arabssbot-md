import http from "node:http";
import { getMetricsSnapshot } from "./prod-metrics.js";
import { detectPlatformInfo } from "./platform.js";

export function startHealthServer() {
  const port = Number(process.env.HEALTH_PORT || process.env.PORT || 0);
  if (!port) return null;

  const server = http.createServer((req, res) => {
    if (req.url === "/health" || req.url === "/") {
      const m = getMetricsSnapshot();
      const body = JSON.stringify({
        status: "ok",
        platform: detectPlatformInfo().osName,
        waConnected: Boolean(globalThis.__activeSock?.user?.id),
        ...m
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(body);
      return;
    }
    res.writeHead(404);
    res.end("Not Found");
  });

  server.listen(port, "0.0.0.0", () => {
    console.log(`🩺 Healthcheck endpoint aktif di port ${port} (/health)`);
  });
  server.unref?.();
  return server;
}
