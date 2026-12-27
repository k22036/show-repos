import { expect, test } from "bun:test";

import { ownerLoginSchema } from "@/libs/catalog/ownerLogin";

test.each([
  {
    name: "trims surrounding whitespace",
    input: " Octo-Cat123 ",
    expected: "Octo-Cat123",
  },
  {
    name: "accepts managed user logins",
    input: "mona-cat_octo",
    expected: "mona-cat_octo",
  },
  {
    name: "accepts GitHub App bot logins",
    input: "github-actions[bot]",
    expected: "github-actions[bot]",
  },
  {
    name: "accepts a 39-character login",
    input: "a".repeat(39),
    expected: "a".repeat(39),
  },
  {
    name: "accepts the 255-character input limit",
    input: "a".repeat(255),
    expected: "a".repeat(255),
  },
])("$name", ({ input, expected }) => {
  expect(ownerLoginSchema.safeParse(input).data).toBe(expected);
});

test.each([
  { name: "an empty login", input: "" },
  { name: "whitespace only", input: "   " },
  { name: "input exceeding 255 characters", input: "a".repeat(256) },
  { name: "a slash", input: "foo/bar" },
  { name: "an embedded space", input: "foo bar" },
  { name: "a query delimiter", input: "foo?bar" },
  { name: "an unsupported bracket suffix", input: "foo[admin]" },
])("rejects $name", ({ input }) => {
  expect(ownerLoginSchema.safeParse(input).success).toBe(false);
});
