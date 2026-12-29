import {
  Markdown,
  type MarkdownToJSX,
  RuleType,
  sanitizer,
} from "markdown-to-jsx/react";
import type { ComponentProps } from "react";

import { ReadmeCodeBlock } from "./ReadmeCodeBlock";

function ReadmeLink({
  href,
  children,
}: Pick<ComponentProps<"a">, "href" | "children">) {
  if (!href) return children;
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

const options: MarkdownToJSX.Options = {
  wrapper: null,
  overrides: {
    a: ReadmeLink,
    img: ({ src, alt }: Pick<ComponentProps<"img">, "src" | "alt">) => (
      <ReadmeLink href={typeof src === "string" ? src : undefined}>
        {alt || "View image"}
      </ReadmeLink>
    ),
    h1: { component: "h3" },
    h2: { component: "h4" },
    h3: { component: "h5" },
    h4: { component: "h6" },
    input: { props: { disabled: true } },
    table: ({ children }: Pick<ComponentProps<"table">, "children">) => (
      <div className="overflow-x-auto">
        <table>{children}</table>
      </div>
    ),
  },
  renderRule(next, node, _renderChildren, state) {
    if (
      node.type === RuleType.htmlBlock ||
      node.type === RuleType.htmlSelfClosing ||
      node.type === RuleType.htmlComment
    ) {
      return null;
    }
    if (node.type === RuleType.codeBlock && node.lang) {
      return (
        <ReadmeCodeBlock
          key={state.key}
          code={node.text}
          language={node.lang}
        />
      );
    }
    return next();
  },
};

export default function ReadmeMarkdown({
  markdown,
  url,
}: {
  markdown: string;
  url: string;
}) {
  return (
    <div className="readme-markdown">
      <Markdown
        options={{
          ...options,
          sanitizer(value, tag, attribute) {
            const safeValue = sanitizer(value, tag, attribute);
            if (!safeValue) return null;
            const resolved = URL.parse(safeValue, url);
            if (!resolved || !["https:", "http:"].includes(resolved.protocol)) {
              return null;
            }
            return resolved.href;
          },
        }}
      >
        {markdown}
      </Markdown>
    </div>
  );
}
