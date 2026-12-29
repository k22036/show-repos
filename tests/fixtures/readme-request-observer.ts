export function startReadmeRequestObserver(nextOrigin: string) {
  const repositories: (string | null)[] = [];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const { pathname, search, searchParams } = new URL(request.url);
      if (pathname === "/api/readme") {
        repositories.push(searchParams.get("repository"));
      }

      const upstreamUrl = new URL(nextOrigin);
      upstreamUrl.pathname = pathname;
      upstreamUrl.search = search;
      return fetch(new Request(upstreamUrl, request), {
        decompress: false,
        redirect: "manual",
      });
    },
  });

  return {
    origin: server.url.origin,
    repositories,
    stop: () => server.stop(true),
  };
}
