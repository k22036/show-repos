import type { Page } from "playwright";

export class CatalogPage {
  constructor(private readonly page: Page) {}

  get ownerInput() {
    return this.page.getByLabel("GitHub username");
  }

  get portfolioLink() {
    return this.page.getByRole("link", { name: "Portfolio" });
  }

  get returnLink() {
    return this.page.getByRole("link", { name: "Back to k22036" });
  }

  get error() {
    return this.page.getByRole("alert");
  }

  repository(name: string) {
    return this.page.getByRole("link", { name, exact: true });
  }

  async selectOwner(login: string) {
    await this.ownerInput.fill(login);
    await this.page.getByRole("button", { name: "View repositories" }).click();
  }

  async returnToDefaultOwner() {
    await this.returnLink.click();
  }

  async retry() {
    await this.page.getByRole("button", { name: "Try again" }).click();
  }
}
