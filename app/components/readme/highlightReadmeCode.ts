import { createHighlighterCore, type LanguageInput } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import theme from "shiki/themes/github-light-high-contrast.mjs";

const grammars: Record<string, LanguageInput> = {
  c: () => import("shiki/langs/c.mjs"),
  cpp: () => import("shiki/langs/cpp.mjs"),
  css: () => import("shiki/langs/css.mjs"),
  diff: () => import("shiki/langs/diff.mjs"),
  docker: () => import("shiki/langs/docker.mjs"),
  go: () => import("shiki/langs/go.mjs"),
  html: () => import("shiki/langs/html.mjs"),
  java: () => import("shiki/langs/java.mjs"),
  javascript: () => import("shiki/langs/javascript.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  jsx: () => import("shiki/langs/jsx.mjs"),
  python: () => import("shiki/langs/python.mjs"),
  ruby: () => import("shiki/langs/ruby.mjs"),
  rust: () => import("shiki/langs/rust.mjs"),
  shellscript: () => import("shiki/langs/shellscript.mjs"),
  sql: () => import("shiki/langs/sql.mjs"),
  toml: () => import("shiki/langs/toml.mjs"),
  tsx: () => import("shiki/langs/tsx.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  xml: () => import("shiki/langs/xml.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
};

const aliases = new Map([
  ["bash", "shellscript"],
  ["c++", "cpp"],
  ["cjs", "javascript"],
  ["cts", "typescript"],
  ["dockerfile", "docker"],
  ["js", "javascript"],
  ["mjs", "javascript"],
  ["mts", "typescript"],
  ["py", "python"],
  ["rb", "ruby"],
  ["rs", "rust"],
  ["sh", "shellscript"],
  ["shell", "shellscript"],
  ["ts", "typescript"],
  ["yml", "yaml"],
  ["zsh", "shellscript"],
]);

// Keep the theme's text colors above 7:1 on the README code background.
const codeColorReplacements = {
  "#59636e": "#414852",
  "#a0111f": "#8f0e1c",
  "#622cbc": "#5523a6",
  // These foregrounds rely on dark token backgrounds in the original theme.
  "#f6f8fa": "#8f0e1c",
  "#e6eaef": "#023b95",
};

let highlighter: ReturnType<typeof createHighlighterCore> | undefined;

export async function highlightReadmeCode(code: string, language: string) {
  const lang = aliases.get(language) ?? language;
  if (!Object.hasOwn(grammars, lang)) return undefined;

  highlighter ??= createHighlighterCore({
    engine: createJavaScriptRegexEngine(),
    themes: [theme],
    langs: [],
  });
  const shiki = await highlighter;
  if (!shiki.getLoadedLanguages().includes(lang)) {
    await shiki.loadLanguage(grammars[lang]);
  }

  return shiki.codeToTokens(code, {
    lang,
    theme: "github-light-high-contrast",
    colorReplacements: codeColorReplacements,
    tokenizeMaxLineLength: 1_000,
  }).tokens;
}
