#!/usr/bin/env node

import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const STABLE_VERSION = /^(\d+\.\d+)\.(\d+)$/;
const PRERELEASE_VERSION = /^(\d+\.\d+\.\d+-(?:beta|rc))\.(\d+)$/;

export function getNextVersion(version) {
  const match = STABLE_VERSION.exec(version) ?? PRERELEASE_VERSION.exec(version);
  if (!match) {
    throw new Error(`Cannot bump version: "${version}"`);
  }

  return `${match[1]}.${Number(match[2]) + 1}`;
}

export function bumpPackageJsonVersion(source) {
  const current = JSON.parse(source).version;
  const version = getNextVersion(current);

  return {
    source: source.replace(`"version": "${current}"`, `"version": "${version}"`),
    version,
  };
}

function main() {
  const { source, version } = bumpPackageJsonVersion(readFileSync("package.json", "utf8"));
  writeFileSync("package.json", source);
  console.log(version);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
