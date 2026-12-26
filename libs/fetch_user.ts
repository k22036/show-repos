import { octokit } from "./octokit_auth";

export function getUserData(username: string) {
  return octokit.rest.users.getByUsername({ username });
}
