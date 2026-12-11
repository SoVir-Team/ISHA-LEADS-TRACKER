// Stop accepting new requests, let in-flight ones finish (up to timeoutMs),
// then close the database connection. Used when Docker stops a container during a deploy.
export async function gracefulStop(server, disconnect, timeoutMs = 10_000) {
  const closed = new Promise((resolve) => server.close(resolve));
  server.closeIdleConnections?.();
  const timer = setTimeout(() => server.closeAllConnections?.(), timeoutMs);
  await closed;
  clearTimeout(timer);
  await disconnect();
}
