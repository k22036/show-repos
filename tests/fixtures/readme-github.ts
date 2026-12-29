import { DEFAULT_CATALOG_OWNER } from "@/libs/catalog/defaults";

const { login } = DEFAULT_CATALOG_OWNER;
export const alternateReadmeOwner = "other-owner";
export const sharedReadmeRepository = "guide-shared";
export const typescriptExample =
  '// Show this HTML as text\nconst message: string = "<script>example</script>";\n\n  console.log(message);';
export const unknownLanguageExample = "  keep this indentation";
const guideMarkdown = [
  "# Setup guide",
  "| Command | Purpose |\n| --- | --- |\n| `bun install` | Install dependencies |",
  "- [x] Configured",
  "See the setup note[^Setup].\n\n[^setup]: Run this from the project root.",
  "[Installation](docs/install.md)",
  "[Repository license](/LICENSE)",
  "[External documentation](//example.com/docs)",
  "[Unsupported link](javascript:void(0))",
  "[Email the maintainer](mailto:maintainer@example.com)",
  "![Project diagram](docs/diagram.png)",
  "[![Build status](docs/build.svg)](https://example.com/build)",
  "<script>Hidden script text</script>",
  "<div>Hidden block text</div>",
  "An example with <span>hidden inline text</span>.",
  ["```TS", typescriptExample, "```"].join("\n"),
  ["```unknown", unknownLanguageExample, "```"].join("\n"),
  "```\ncode without a language\n```",
  ["```text", "long-command-".repeat(40), "```"].join("\n"),
].join("\n\n");

export function startReadmeGitHubMock() {
  const slowRequested = Promise.withResolvers<void>();
  const releaseSlow = Promise.withResolvers<void>();
  const slowResponded = Promise.withResolvers<void>();
  const readmeRequests: { fullName: string; authorization: string | null }[] =
    [];
  const repositoryNames = [
    "guide-slow",
    "guide-missing",
    "guide-error",
    "outside-filter",
    ...Array.from({ length: 20 }, (_, index) => `guide-sample-${index + 1}`),
    "guide-ready",
    "guide-cache",
    "guide-switch",
    "guide-private",
    sharedReadmeRepository,
  ];
  const api = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      const user = pathname.match(/^\/users\/([^/]+)(\/repos)?$/);
      if (user) {
        const [, owner, repos] = user;
        if (owner !== login && owner !== alternateReadmeOwner) {
          return new Response(null, { status: 404 });
        }
        const ownerUrl = `https://github.com/${owner}`;
        if (!repos) return Response.json({ login: owner, html_url: ownerUrl });

        const names =
          owner === login ? repositoryNames : [sharedReadmeRepository];
        const firstId = owner === login ? 1 : repositoryNames.length + 1;
        return Response.json(
          names.map((name, index) => ({
            id: firstId + index,
            name,
            full_name: `${owner}/${name}`,
            html_url: `${ownerUrl}/${name}`,
            private: name === "guide-private",
            fork: false,
            updated_at: "2026-12-20T00:00:00Z",
          })),
        );
      }

      const match = pathname.match(/^\/repos\/([^/]+)\/([^/]+)\/readme$/);
      if (!match) return new Response(null, { status: 404 });
      const [, owner, name] = match;
      const fullName = `${owner}/${name}`;
      const authorization = request.headers.get("authorization");
      readmeRequests.push({ fullName, authorization });

      if (fullName === `${alternateReadmeOwner}/${sharedReadmeRepository}`) {
        return githubReadme(fullName, "# Alternate owner's guide");
      }
      if (owner !== login) return new Response(null, { status: 404 });
      if (name === sharedReadmeRepository) {
        return githubReadme(fullName, "# Default owner's guide");
      }
      if (name === "guide-slow") {
        slowRequested.resolve();
        await releaseSlow.promise;
        slowResponded.resolve();
        return githubReadme(fullName, "# Outdated README");
      }
      if (["guide-ready", "guide-cache", "guide-switch"].includes(name)) {
        return githubReadme(fullName, guideMarkdown);
      }
      if (name === "guide-private" && authorization) {
        return githubReadme(fullName, "# Private README");
      }
      return new Response(null, { status: name === "guide-error" ? 503 : 404 });
    },
  });

  return {
    origin: api.url.origin,
    readmeRequests,
    slowRequested: slowRequested.promise,
    slowResponded: slowResponded.promise,
    releaseSlow: () => releaseSlow.resolve(),
    stop: () => api.stop(true),
  };
}

function githubReadme(fullName: string, markdown: string) {
  return Response.json({
    encoding: "base64",
    content: Buffer.from(markdown).toString("base64"),
    html_url: `https://github.com/${fullName}/blob/release/v2/.github/README.md`,
    path: ".github/README.md",
  });
}
