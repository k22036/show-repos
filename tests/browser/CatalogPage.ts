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

  get searchInput() {
    return this.page.getByRole("searchbox", { name: "Search repositories" });
  }

  get repositoryResults() {
    return this.page.getByRole("region", { name: "Repository results" });
  }

  repository(name: string) {
    return this.page.getByRole("link", { name, exact: true });
  }

  previewButton(name: string) {
    return this.page.getByRole("button", {
      name: `Preview README for ${name}`,
    });
  }

  isPreviewButtonFocused(name: string) {
    return this.previewButton(name).evaluate(
      (button) => button === document.activeElement,
    );
  }

  readmePane(name: string) {
    return this.page.getByRole("complementary", { name: `${name} README` });
  }

  readmeDialog(name: string) {
    return this.page.getByRole("dialog", { name: `${name} README` });
  }

  readmeHeading(repository: string, title: string) {
    return this.readmePane(repository)
      .or(this.readmeDialog(repository))
      .getByRole("heading", { name: title });
  }

  openReadme(name: string) {
    return this.previewButton(name).click();
  }

  closeReadme() {
    return this.page
      .getByRole("button", { name: "Close README preview" })
      .click();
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
