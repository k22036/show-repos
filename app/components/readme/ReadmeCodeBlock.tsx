import { Fragment, useEffect, useState } from "react";
import type { ThemedToken } from "shiki/types";

const maxHighlightedCodeLength = 20_000;

export function ReadmeCodeBlock({
  code,
  language,
}: {
  code: string;
  language: string;
}) {
  const [highlighted, setHighlighted] = useState<{
    code: string;
    language: string;
    lines: ThemedToken[][];
  }>();

  useEffect(() => {
    const lang = language.toLowerCase();
    if (
      code.length > maxHighlightedCodeLength ||
      lang === "text" ||
      lang === "plaintext"
    ) {
      return undefined;
    }

    let active = true;
    async function highlight() {
      try {
        const { highlightReadmeCode } = await import("./highlightReadmeCode");
        if (!active) return;
        const lines = await highlightReadmeCode(code, lang);
        if (active && lines) setHighlighted({ code, language, lines });
      } catch {
        // Keep the original code readable if highlighting is unavailable.
      }
    }
    void highlight();

    return () => {
      active = false;
    };
  }, [code, language]);

  const lines =
    highlighted?.code === code && highlighted.language === language
      ? highlighted.lines
      : undefined;

  return (
    <pre>
      <code className={`language-${language} lang-${language}`}>
        {lines
          ? lines.map((line, index) => (
              <Fragment key={index}>
                {index > 0 && "\n"}
                {line.map(({ offset, color, content }) => (
                  <span key={offset} style={{ color }}>
                    {content}
                  </span>
                ))}
              </Fragment>
            ))
          : code}
      </code>
    </pre>
  );
}
