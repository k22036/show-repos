import {
  Markdown,
  type MarkdownToJSX,
  RuleType,
  sanitizer,
} from "markdown-to-jsx/react";
import { type ComponentProps, createContext, useContext, useId } from "react";

import type { Readme } from "@/libs/github/readme";

import { ReadmeCodeBlock } from "./ReadmeCodeBlock";

const InsideReadmeLink = createContext(false);
const ReadmeId = createContext("");

function ReadmeLink({
  href,
  children,
}: Pick<ComponentProps<"a">, "href" | "children">) {
  if (!href) return children;
  return (
    <a href={href} target="_blank" rel="noreferrer">
      <InsideReadmeLink value={true}>{children}</InsideReadmeLink>
    </a>
  );
}

function ReadmeImage({ src, alt }: Pick<ComponentProps<"img">, "src" | "alt">) {
  const insideLink = useContext(InsideReadmeLink);
  const label = alt || "View image";
  if (insideLink) return label;
  return (
    <ReadmeLink href={typeof src === "string" ? src : undefined}>
      {label}
    </ReadmeLink>
  );
}

function slugify(name: string) {
  return encodeURIComponent(name.toLowerCase());
}

function footnoteId(readmeId: string, slug: string) {
  return `${readmeId}-footnote-${slug}`;
}

function ReadmeFootnote({
  id,
  children,
}: Pick<ComponentProps<"div">, "id" | "children">) {
  const readmeId = useContext(ReadmeId);
  return (
    <div id={id && footnoteId(readmeId, id)} tabIndex={-1}>
      {children}
    </div>
  );
}

function ReadmeFootnoteReference({ label }: { label: string }) {
  const insideLink = useContext(InsideReadmeLink);
  const targetId = footnoteId(useContext(ReadmeId), slugify(label));
  if (insideLink) return <sup>{label}</sup>;
  return (
    <a
      href={`#${encodeURIComponent(targetId)}`}
      onClick={(event) => {
        const target = document.getElementById(targetId);
        if (!target) return;
        event.preventDefault();
        target.focus();
      }}
    >
      <sup>{label}</sup>
    </a>
  );
}

const options = {
  wrapper: null,
  slugify,
  overrides: {
    a: ReadmeLink,
    img: ReadmeImage,
    // The renderer wraps each generated footnote in a div with an ID.
    div: ReadmeFootnote,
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
    if (node.type === RuleType.footnoteReference) {
      return <ReadmeFootnoteReference key={state.key} label={node.text} />;
    }
    return next();
  },
} satisfies MarkdownToJSX.Options;

export default function ReadmeMarkdown({ markdown, url, rootUrl }: Readme) {
  const id = useId();

  return (
    <ReadmeId value={id}>
      <div className="readme-markdown">
        <Markdown
          options={{
            ...options,
            sanitizer(value, tag, attribute) {
              const safeValue = sanitizer(value, tag, attribute);
              if (!safeValue) return null;
              const repositoryRelative =
                rootUrl &&
                safeValue.startsWith("/") &&
                !safeValue.startsWith("//");
              const resolved = repositoryRelative
                ? URL.parse(`.${safeValue}`, rootUrl)
                : URL.parse(safeValue, url);
              if (
                !resolved ||
                !["https:", "http:"].includes(resolved.protocol)
              ) {
                return null;
              }
              return resolved.href;
            },
          }}
        >
          {markdown}
        </Markdown>
      </div>
    </ReadmeId>
  );
}
