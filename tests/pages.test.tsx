import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { appPath, isAnalyticsPath } from "../src/paths";
import App from "../src/App";

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, "", "/");
  vi.stubEnv("BASE_URL", "/meat-rest/");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  history.replaceState(null, "", "/");
});
it("resolves resource and navigation paths within repository prefix", () => {
  expect(appPath()).toBe("/meat-rest/");
  expect(appPath("/images/ribeye.jpg")).toBe("/meat-rest/images/ribeye.jpg");
  expect(isAnalyticsPath("/meat-rest/analytics/")).toBe(true);
  expect(isAnalyticsPath("/meat-rest/analytics/index.html")).toBe(true);
  expect(isAnalyticsPath("/meat-rest/analytics")).toBe(true);
  expect(isAnalyticsPath("/unrelated/analytics")).toBe(false);
});
it("opens analytics directly on GitHub Pages without restaurant tracking", async () => {
  history.replaceState(null, "", "/meat-rest/analytics/");
  render(<App />);
  expect(
    (await screen.findAllByText("Недостаточно данных", {}, { timeout: 5000 }))
      .length,
  ).toBe(3);
  expect(
    screen.getByRole("link", { name: "В ресторан" }).getAttribute("href"),
  ).toBe("/meat-rest/");
  expect(localStorage.getItem("myaso.events")).toBeNull();
});
it("keeps catalog home and hero image under deployment prefix", () => {
  history.replaceState(null, "", "/meat-rest/");
  render(<App />);
  expect(
    screen.getByRole("link", { name: "МЯСО — главная" }).getAttribute("href"),
  ).toBe("/meat-rest/");
  expect(
    screen
      .getByAltText("Сочный стейк с овощами и розмарином")
      .getAttribute("src"),
  ).toBe("/meat-rest/images/hero.jpg");
});

it("keeps explicit analytics HTML entry out of the restaurant funnel", async () => {
  history.replaceState(null, "", "/meat-rest/analytics/index.html");
  render(<App />);
  expect(
    (await screen.findAllByText("Недостаточно данных", {}, { timeout: 5000 }))
      .length,
  ).toBe(3);
  expect(localStorage.getItem("myaso.events")).toBeNull();
});
