import { describe, expect, it } from "vitest";
import { bumpPackageJsonVersion, getNextVersion } from "../.github/scripts/bump-version.mjs";
import { isMergedAfterTag } from "../.github/scripts/collect-release-notes.mjs";
import { validateVersion } from "../.github/scripts/validate-version.mjs";

describe("release version policy", () => {
  it("publishes stable versions to latest", () => {
    expect(validateVersion("1.0.0", "1.0.0-rc.2")).toEqual({
      npmTag: "latest",
      prerelease: false,
    });
  });

  it("publishes stable versions to next when publishConfig.tag is next", () => {
    expect(validateVersion("0.2.0", "0.2.0-rc.0", "next")).toEqual({
      npmTag: "next",
      prerelease: false,
    });
  });

  it("rejects unsupported publishConfig.tag values", () => {
    expect(() => validateVersion("0.2.0", "0.1.3", "canary")).toThrow(
      'Only latest and next are allowed as publishConfig.tag: "canary"',
    );
  });

  it("rejects publishConfig.tag on prerelease versions", () => {
    expect(() => validateVersion("1.0.0-rc.1", "1.0.0-rc.0", "next")).toThrow(
      'publishConfig.tag cannot be combined with a prerelease version: "1.0.0-rc.1"',
    );
  });

  it("publishes rc versions to rc using semver ordering", () => {
    expect(validateVersion("1.0.0-rc.10", "1.0.0-rc.2")).toEqual({
      npmTag: "rc",
      prerelease: true,
    });
  });

  it("publishes beta versions to beta", () => {
    expect(validateVersion("1.0.0-beta.1", "1.0.0-beta.0")).toEqual({
      npmTag: "beta",
      prerelease: true,
    });
  });

  it("rejects unsupported prerelease channels", () => {
    expect(() => validateVersion("1.0.0-alpha.1", "0.9.0")).toThrow(
      'Only beta and rc prereleases can be published: "1.0.0-alpha.1"',
    );
  });

  it("rejects versions that do not advance", () => {
    expect(() => validateVersion("1.0.0-rc.1", "1.0.0-rc.2")).toThrow(
      "Version must be greater than the previous version",
    );
  });
});

describe("release note range", () => {
  const ancestors = new Set([
    "previous:included",
    "previous:future",
    "previous:HEAD",
    "included:HEAD",
    "previous:previous",
  ]);
  const isAncestor = (ancestor, descendant) => ancestors.has(`${ancestor}:${descendant}`);

  it("includes only merges reachable from the release HEAD and strictly after the tag", () => {
    expect(isMergedAfterTag("included", "previous", "HEAD", isAncestor)).toBe(true);
    expect(isMergedAfterTag("future", "previous", "HEAD", isAncestor)).toBe(false);
    expect(isMergedAfterTag("previous", "previous", "HEAD", isAncestor)).toBe(false);
  });

  it("still excludes future merges when there is no previous tag", () => {
    expect(isMergedAfterTag("included", null, "HEAD", isAncestor)).toBe(true);
    expect(isMergedAfterTag("future", null, "HEAD", isAncestor)).toBe(false);
  });
});

describe("automatic release version for web-framework updates", () => {
  it("bumps the patch number of stable versions", () => {
    expect(getNextVersion("0.2.13")).toBe("0.2.14");
    expect(getNextVersion("1.9.99")).toBe("1.9.100");
  });

  it("stays on the prerelease channel instead of promoting to stable", () => {
    expect(getNextVersion("1.0.0-beta.9")).toBe("1.0.0-beta.10");
    expect(getNextVersion("1.0.0-rc.0")).toBe("1.0.0-rc.1");
  });

  it("produces versions the publish workflow accepts", () => {
    for (const version of ["0.2.13", "1.0.0-beta.9", "1.0.0-rc.0"]) {
      expect(() => validateVersion(getNextVersion(version), version)).not.toThrow();
    }
  });

  it("rejects versions outside the release policy", () => {
    for (const version of ["1.0.0-alpha.1", "1.0", "", undefined]) {
      expect(() => getNextVersion(version)).toThrow("Cannot bump version");
    }
  });

  it("changes only the package version and keeps the file formatting", () => {
    const source = '{\n  "name": "x",\n  "version": "0.2.13",\n  "files": ["dist"]\n}\n';

    expect(bumpPackageJsonVersion(source)).toEqual({
      source: source.replace("0.2.13", "0.2.14"),
      version: "0.2.14",
    });
  });
});
