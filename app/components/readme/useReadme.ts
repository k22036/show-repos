import { useEffect, useState } from "react";

import type { Readme } from "@/libs/github/readme";
import { httpStatus } from "@/libs/httpStatus";

type ReadmeState =
  | { status: "loading" | "missing" | "error" }
  | { status: "ready"; readme: Readme };

export function useReadme(fullName: string): ReadmeState {
  const [state, setState] = useState<ReadmeState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function loadReadme() {
      const query = new URLSearchParams({ repository: fullName });
      const response = await fetch(`/api/readme?${query}`, { signal });
      signal.throwIfAborted();
      if (response.status === httpStatus.notFound) {
        setState({ status: "missing" });
        return;
      }
      if (!response.ok) throw new Error("README request failed.");

      const payload: unknown = await response.json();
      signal.throwIfAborted();
      if (
        !payload ||
        typeof payload !== "object" ||
        !("markdown" in payload) ||
        typeof payload.markdown !== "string" ||
        !("url" in payload) ||
        typeof payload.url !== "string"
      ) {
        throw new Error("Unexpected README response.");
      }
      setState({
        status: "ready",
        readme: {
          markdown: payload.markdown,
          url: payload.url,
          rootUrl:
            "rootUrl" in payload && typeof payload.rootUrl === "string"
              ? payload.rootUrl
              : undefined,
        },
      });
    }

    void loadReadme().catch(() => {
      if (!signal.aborted) setState({ status: "error" });
    });
    return () => controller.abort();
  }, [fullName]);

  return state;
}
