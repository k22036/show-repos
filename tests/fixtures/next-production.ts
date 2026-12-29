import { constants } from "node:fs";
import { cp, mkdtemp, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const projectRoot = join(import.meta.dir, "../..");
const projectFiles = [
  "app",
  "libs",
  "next.config.mjs",
  "node_modules",
  "package.json",
  "postcss.config.mjs",
  "proxy.ts",
  "tsconfig.json",
];
export async function createNextProductionProject(
  githubOrigin: string,
  { renderHomeOnRequest = false, githubToken = "" } = {},
) {
  const directory = await mkdtemp(join(tmpdir(), "show-repos-"));
  const removeProject = () => rm(directory, { force: true, recursive: true });

  try {
    for (const file of projectFiles) {
      await cp(join(projectRoot, file), join(directory, file), {
        recursive: true,
        verbatimSymlinks: true,
        mode: constants.COPYFILE_FICLONE,
      });
    }

    const authFile = Bun.file(join(directory, "libs/octokit_auth.ts"));
    const source = await authFile.text();
    const mockSource = source.replaceAll(
      "new Octokit({",
      `new Octokit({ baseUrl: ${JSON.stringify(githubOrigin)},`,
    );
    if (mockSource === source) throw new Error("Could not configure Octokit.");
    await Bun.write(authFile, mockSource);

    if (renderHomeOnRequest) {
      // Let the first browser request reach the error boundary before ISR has cached a page.
      const homePage = join(directory, "app/page.tsx");
      await rename(homePage, join(directory, "app/fixture-home.tsx"));
      await Bun.write(
        homePage,
        `import { connection } from "next/server";
import Home from "./fixture-home";

export default async function Page() {
  await connection();
  return <Home />;
}
`,
      );
    }
  } catch (error) {
    await removeProject();
    throw error;
  }

  const nextCli = join(directory, "node_modules/next/dist/bin/next");
  const runNext = (...args: string[]) =>
    Bun.spawn([process.execPath, "--bun", nextCli, ...args], {
      cwd: directory,
      env: {
        ...process.env,
        NODE_ENV: "production",
        NEXT_TELEMETRY_DISABLED: "1",
        OCTOKIT_AUTH_TOKEN: githubToken,
      },
      stdout: "pipe",
      stderr: "pipe",
      signal: AbortSignal.timeout(90_000),
    });

  return {
    async build() {
      const build = runNext("build");
      const [exitCode, stdout, stderr] = await Promise.all([
        build.exited,
        new Response(build.stdout).text(),
        new Response(build.stderr).text(),
      ]);
      if (exitCode !== 0) {
        throw new Error(`Next.js build failed\n${stdout}\n${stderr}`);
      }
    },
    expireHomePage: () => expireHomePage(directory),
    start: () =>
      observeServer(runNext("start", "--hostname", "127.0.0.1", "--port", "0")),
    [Symbol.asyncDispose]: removeProject,
  };
}

async function expireHomePage(directory: string) {
  const file = Bun.file(join(directory, ".next/prerender-manifest.json"));
  const manifest: unknown = await file.json();
  if (
    !isRecord(manifest) ||
    !isRecord(manifest.routes) ||
    !isRecord(manifest.routes["/"])
  ) {
    throw new Error("Missing home page in Next.js prerender manifest.");
  }

  const home = manifest.routes["/"];
  const originalInterval = home.initialRevalidateSeconds;
  // Shorten the interval in the temporary build so the first request triggers ISR.
  home.initialRevalidateSeconds = 1;
  await Bun.write(file, JSON.stringify(manifest));
  await Bun.sleep(1_100);
  return originalInterval;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function observeServer(server: Bun.Subprocess<"ignore", "pipe", "pipe">) {
  const stdout = collectOutput(server.stdout);
  const stderr = collectOutput(server.stderr);

  async function waitFor<T>(label: string, read: () => T | undefined) {
    const deadline = performance.now() + 10_000;
    do {
      const result = read();
      if (result !== undefined) return result;
      if (server.exitCode !== null) break;
      await Bun.sleep(25);
    } while (performance.now() < deadline);
    throw new Error(
      `Could not observe ${label}.\n${stdout.text}\n${stderr.text}`,
    );
  }

  return {
    waitForUrl: () =>
      waitFor(
        "the Next.js server address",
        () => stdout.text.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0],
      ),
    waitForError: (message: string) =>
      waitFor(
        `the Next.js error ${message}`,
        () => stderr.text.includes(message) || undefined,
      ),
    async [Symbol.asyncDispose]() {
      server.kill();
      await Promise.all([stdout.done, stderr.done, server.exited]);
    },
  };
}

function collectOutput(stream: ReadableStream<Uint8Array<ArrayBuffer>>) {
  let text = "";
  const done = (async () => {
    for await (const chunk of stream.pipeThrough(new TextDecoderStream())) {
      text += chunk;
    }
  })();
  return {
    get text() {
      return text;
    },
    done,
  };
}
