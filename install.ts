#!/usr/bin/env bun
import * as p from "@clack/prompts";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

type Entry = {
  name: string;
  /** Path inside this repo */
  source: string;
  /** Path relative to $HOME */
  target: string;
  /** Binary that should exist for this config to be useful */
  bin: string;
};

// Add new dotfiles here.
const entries: Entry[] = [
  { name: "ghostty", source: "ghostty/config.ghostty", target: ".config/ghostty/config.ghostty", bin: "ghostty" },
  { name: "nvim", source: "nvim", target: ".config/nvim", bin: "nvim" },
  { name: "fish", source: "shells/fish/config.fish", target: ".config/fish/config.fish", bin: "fish" },
];

type Dependency = {
  bin: string;
  /** What it is needed for */
  why: string;
  /** Package name in the pacman repos */
  pacman?: string;
  /** How to install it, if it's not in the pacman repos */
  manual?: string;
  optional?: boolean;
  /** Run `<bin> --version` too, for binaries that can exist as a non-working shim */
  verify?: boolean;
};

// Add anything your configs, aliases or shells rely on here.
const dependencies: Dependency[] = [
  { bin: "fish", pacman: "fish", why: "shell" },
  { bin: "ghostty", pacman: "ghostty", why: "terminal" },
  { bin: "nvim", pacman: "neovim", why: "editor" },
  { bin: "eza", pacman: "eza", why: "ll alias" },
  { bin: "zoxide", pacman: "zoxide", why: "z command in fish" },
  { bin: "fzf", pacman: "fzf", why: "interactive zi command (zoxide)" },
  { bin: "rg", pacman: "ripgrep", why: "live grep in nvim" },
  { bin: "tree-sitter", pacman: "tree-sitter-cli", why: "syntax highlighting in nvim" },
  { bin: "cc", pacman: "gcc", why: "compiling nvim treesitter parsers" },
  { bin: "kubectl", pacman: "kubectl", why: "k alias", optional: true },
  { bin: "node", pacman: "nodejs", why: "JS based language servers", optional: true },
  { bin: "typescript-language-server", pacman: "typescript-language-server", why: "TypeScript LSP", optional: true },
  { bin: "vscode-eslint-language-server", manual: "paru -S vscode-langservers-extracted", why: "ESLint LSP", optional: true },
  { bin: "vscode-json-language-server", manual: "paru -S vscode-langservers-extracted", why: "JSON LSP", optional: true },
  { bin: "fixjson", manual: "npm i -g fixjson", why: "JSON format on save", optional: true },
  { bin: "pyright-langserver", pacman: "pyright", why: "Python LSP", optional: true },
  { bin: "gopls", pacman: "gopls", why: "Go LSP", optional: true },
  { bin: "gofmt", pacman: "go", why: "Go format on save", optional: true },
  { bin: "rust-analyzer", manual: "rustup component add rust-analyzer", why: "Rust LSP", verify: true, optional: true },
];

function isAvailable(dep: Dependency) {
  if (!Bun.which(dep.bin)) return false;
  if (!dep.verify) return true;
  return Bun.spawnSync([dep.bin, "--version"], { stdout: "ignore", stderr: "ignore" }).exitCode === 0;
}

function printChecklist() {
  const checked = dependencies.map((dep) => ({ ...dep, ok: isAvailable(dep) }));
  const width = Math.max(...checked.map((d) => d.bin.length));
  const section = (title: string, optional: boolean) => [
    title,
    ...checked
      .filter((d) => !!d.optional === optional)
      .map((d) => `  ${d.ok ? "✓" : "✗"} ${d.bin.padEnd(width)}  ${d.why}`),
  ];

  const lines = [...section("Required", false), "", ...section("Optional", true)];

  const missing = checked.filter((d) => !d.ok);
  const commands = (deps: typeof missing) => {
    const packages = deps.flatMap((d) => d.pacman ?? []);
    return [
      ...(packages.length ? [`  sudo pacman -S ${packages.join(" ")}`] : []),
      ...new Set(deps.flatMap((d) => (d.manual ? [`  ${d.manual}`] : []))),
    ];
  };
  const required = missing.filter((d) => !d.optional);
  const optional = missing.filter((d) => d.optional);
  if (required.length) lines.push("", "Install what's required:", ...commands(required));
  if (optional.length) lines.push("", "Install the optional ones, if you want them:", ...commands(optional));

  // Printed without a box, so the commands can be copied as they are.
  p.log.message(lines.join("\n"));
  if (required.length) p.log.warn(`${plural(required.length, "required tool")} not installed yet.`);
  else p.log.success("All required tools are installed.");
}

const repo = import.meta.dir;
const home = process.env.HOME || homedir();
const dryRun = process.argv.includes("--dry-run");

type State =
  | { kind: "linked" }
  | { kind: "missing" }
  | { kind: "identical" }
  | { kind: "foreign-link"; to: string; broken: boolean }
  | { kind: "differs"; summary: string; diffable: boolean };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const tilde = (path: string) => (path.startsWith(home + "/") ? "~" + path.slice(home.length) : path);

function git(args: string[]) {
  const res = Bun.spawnSync(["git", "--no-pager", "diff", "--no-index", ...args]);
  // git diff --no-index: 0 = same, 1 = different, anything else = error
  if (res.exitCode > 1) throw new Error(res.stderr.toString());
  return res.stdout.toString();
}

function summarize(existing: string, incoming: string): State {
  const existingIsDir = statSync(existing).isDirectory();
  if (existingIsDir !== statSync(incoming).isDirectory()) {
    return {
      kind: "differs",
      diffable: false,
      summary: existingIsDir ? "a whole directory would be replaced by a file" : "a file would be replaced by a directory",
    };
  }

  const stats = git(["--numstat", "--no-renames", existing, incoming]).trim();
  if (!stats) return { kind: "identical" };

  let added = 0, removed = 0, files = 0, binary = 0;
  for (const line of stats.split("\n")) {
    const [a, r] = line.split("\t");
    files++;
    if (a === "-") binary++;
    else {
      added += Number(a);
      removed += Number(r);
    }
  }

  let size: string;
  if (removed === 0 && binary === 0) size = "none of your lines are lost";
  else if (removed <= 5) size = `small: only ${plural(removed, "line")} would be replaced`;
  else if (removed <= 30) size = `medium: ${removed} lines would be replaced`;
  else size = `LARGE: ${removed} lines would be replaced`;

  const details = [`+${added} / -${removed}`];
  if (existingIsDir) details.push(`${plural(files, "file")} differ`);
  if (binary) details.push(`${plural(binary, "binary file")}`);
  return { kind: "differs", diffable: true, summary: `${size} (${details.join(", ")})` };
}

function inspect(source: string, target: string): State {
  const stat = lstatSync(target, { throwIfNoEntry: false });
  if (!stat) return { kind: "missing" };

  const broken = !existsSync(target);
  // Also true if a parent directory is already symlinked into the repo.
  if (!broken && realpathSync(target) === realpathSync(source)) return { kind: "linked" };

  if (stat.isSymbolicLink()) {
    return { kind: "foreign-link", to: resolve(dirname(target), readlinkSync(target)), broken };
  }
  return summarize(target, source);
}

function describe(state: State): string {
  switch (state.kind) {
    case "linked": return "already linked";
    case "missing": return "new, nothing to overwrite";
    case "identical": return "exists with identical content, safe to link";
    case "foreign-link": return state.broken
      ? `broken symlink to ${tilde(state.to)}`
      : `symlinked elsewhere: ${tilde(state.to)}`;
    case "differs": return state.summary;
  }
}

function backupPath(target: string) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `${target}.backup-${stamp}`;
}

function link(source: string, target: string, state: State): string {
  if (dryRun) return `would link ${tilde(target)} -> ${source}`;

  mkdirSync(dirname(target), { recursive: true });

  let backup: string | undefined;
  if (state.kind !== "missing") {
    backup = backupPath(target);
    renameSync(target, backup);
  }

  try {
    symlinkSync(source, target);
  } catch (err) {
    if (backup) renameSync(backup, target);
    throw err;
  }

  if (!backup) return `linked ${tilde(target)}`;
  if (state.kind === "identical") {
    rmSync(backup, { recursive: true });
    return `linked ${tilde(target)}`;
  }
  return `linked ${tilde(target)} (old version saved as ${tilde(backup)})`;
}

function bail(): never {
  p.cancel("Aborted.");
  process.exit(130);
}

if (!process.stdin.isTTY) {
  console.error("This installer is interactive, run it in a terminal.");
  process.exit(1);
}

p.intro(dryRun ? "dotfiles (dry run, nothing will be changed)" : "dotfiles");

if (!Bun.which("git")) {
  p.cancel("git is required to compare existing files.");
  process.exit(1);
}

const items = entries.map((entry) => {
  const source = join(repo, entry.source);
  const target = join(home, entry.target);
  if (!existsSync(source)) {
    p.cancel(`Source is missing from the repo: ${entry.source}`);
    process.exit(1);
  }
  return { ...entry, source, target, state: inspect(source, target), installed: !!Bun.which(entry.bin) };
});

p.note(
  items
    .map((i) => {
      const warn = i.installed ? "" : `\n    ! ${i.bin} is not installed`;
      return `${i.name}  ${tilde(i.target)}\n    ${describe(i.state)}${warn}`;
    })
    .join("\n"),
  "Current state",
);

const candidates = items.filter((i) => i.state.kind !== "linked");
if (candidates.length === 0) {
  printChecklist();
  p.outro("Everything is already linked.");
  process.exit(0);
}

const selected = await p.multiselect({
  message: "What do you want to apply? (space to toggle, a for all, enter to confirm)",
  required: false,
  options: candidates.map((i) => ({
    value: i,
    label: i.name,
    hint: describe(i.state) + (i.installed ? "" : `, ${i.bin} not installed`),
  })),
  // Preselect only what is safe: nothing gets replaced and the tool exists.
  initialValues: candidates.filter((i) => i.installed && (i.state.kind === "missing" || i.state.kind === "identical")),
});
if (p.isCancel(selected)) bail();

// Collect every decision first, so Ctrl+C during the prompts changes nothing.
const approved: typeof selected = [];
for (const item of selected) {
  const { state } = item;
  if (state.kind === "missing" || state.kind === "identical") {
    approved.push(item);
    continue;
  }

  p.log.warn(`${item.name}: ${tilde(item.target)}\n${describe(state)}`);
  while (true) {
    const choice = await p.select({
      message: `Replace ${tilde(item.target)}?`,
      initialValue: "skip",
      options: [
        { value: "skip", label: "Skip" },
        ...(state.kind === "differs" && state.diffable ? [{ value: "diff", label: "Show diff" }] : []),
        { value: "replace", label: "Replace", hint: "the old version is kept as a .backup-* next to it" },
      ],
    });
    if (p.isCancel(choice)) bail();
    if (choice === "diff") {
      console.log(git(["--color=always", item.target, item.source]));
      continue;
    }
    if (choice === "replace") approved.push(item);
    break;
  }
}

let failed = 0;
for (const item of approved) {
  try {
    p.log.success(link(item.source, item.target, item.state));
  } catch (err) {
    failed++;
    p.log.error(`${item.name}: ${err instanceof Error ? err.message : err}`);
  }
}

printChecklist();

if (failed) {
  p.outro(`Done, but ${plural(failed, "link")} failed.`);
  process.exit(1);
}
p.outro(approved.length ? "Done." : "Nothing applied.");
