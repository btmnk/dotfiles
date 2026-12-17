# dotfiles

```sh
./install.sh            # pick what to symlink
./install.sh --dry-run  # same prompts, changes nothing
```

Requires [bun](https://bun.sh) and git.

The installer shows the state of every config, lets you select what to apply, and asks before replacing anything (with the number of affected lines and an optional diff). Replaced files are kept next to the original as `<name>.backup-<timestamp>`.

## Layout

| Path | Linked to |
| --- | --- |
| `ghostty/config.ghostty` | `~/.config/ghostty/config.ghostty` |
| `nvim/` | `~/.config/nvim` |
| `shells/fish/config.fish` | `~/.config/fish/config.fish` |

At the end it prints a checklist of the tools these configs rely on, with the commands to install whatever is missing. The list is `dependencies` in [`install.ts`](install.ts).

To add a new tool, put its config in a folder and add an entry to `entries` in [`install.ts`](install.ts).

## nvim

Needs Neovim 0.12+. Plugins are installed by the built-in `vim.pack` on first start (versions are pinned in `nvim/nvim-pack-lock.json`, update with `:lua vim.pack.update()`).

Optional tools, each feature turns on once the binary is on your `PATH`:

| Feature | Needs |
| --- | --- |
| Syntax highlighting (parsers) | `tree-sitter-cli`, a C compiler |
| Live grep | `ripgrep` |
| Go | `gopls`, `gofmt` |
| Python | `pyright` |
| Rust | `rust-analyzer` |
| TypeScript / JavaScript | `typescript-language-server` |
| ESLint incl. fix on save | `vscode-langservers-extracted`, node |
| JSON, format on save | `vscode-langservers-extracted`, `fixjson`, node |
