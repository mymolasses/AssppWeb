import { describe, it, expect } from "vitest";
import { config, parseQuickLinks } from "../src/config.js";

describe("config", () => {
  it('exposes the release package version', () => {
    expect(config.appVersion).toBe('1.3.13');
  });
  it("should have default port 8080", () => {
    expect(config.port).toBe(8080);
  });

  it("should have default data directory", () => {
    expect(config.dataDir).toBe("./data");
  });

  it("parses valid http/https quickLinks and rejects unsafe protocols", () => {
    const parsed = parseQuickLinks(JSON.stringify([
      { name: "Panel", url: "https://panel.example.com", group: "tunnel", desc: "Console", icon: "bolt" },
      { name: "Bad", url: "javascript:alert(1)" },
      { name: "", url: "https://empty.example.com" },
    ]));
    expect(parsed).toEqual([
      { name: "Panel", url: "https://panel.example.com/", group: "tunnel", desc: "Console", icon: "bolt" },
    ]);
    expect(parseQuickLinks("not-json")).toEqual([]);
  });
});
