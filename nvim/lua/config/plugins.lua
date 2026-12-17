local parsers = {
  "bash", "css", "fish", "go", "gomod", "html", "javascript", "json",
  "python", "rust", "toml", "tsx", "typescript", "yaml",
}

-- Has to be registered before vim.pack.add() to also run on first install
vim.api.nvim_create_autocmd("PackChanged", {
  callback = function(ev)
    local data = ev.data
    if data.spec.name == "nvim-treesitter" and data.kind == "update" then
      if not data.active then
        vim.cmd.packadd("nvim-treesitter")
      end
      vim.cmd("TSUpdate")
    end
  end,
})

local gh = function(repo)
  return "https://github.com/" .. repo
end

vim.pack.add({
  gh("neovim/nvim-lspconfig"),
  { src = gh("saghen/blink.cmp"), version = vim.version.range("1.*") },
  gh("stevearc/conform.nvim"),
  { src = gh("nvim-treesitter/nvim-treesitter"), version = "main" },
  gh("nvim-lua/plenary.nvim"),
  gh("nvim-tree/nvim-web-devicons"),
  gh("nvim-telescope/telescope.nvim"),
  gh("nvim-telescope/telescope-file-browser.nvim"),
  gh("nvim-lualine/lualine.nvim"),
  gh("marko-cerovac/material.nvim"),
})

-- colorscheme
vim.g.material_style = "deep ocean"
vim.cmd.colorscheme("material")

-- treesitter (compiling parsers needs the tree-sitter CLI)
if vim.fn.executable("tree-sitter") == 1 then
  require("nvim-treesitter").install(parsers)
end

vim.api.nvim_create_autocmd("FileType", {
  group = vim.api.nvim_create_augroup("treesitter_start", {}),
  callback = function(ev)
    -- no-op for filetypes without an installed parser
    pcall(vim.treesitter.start, ev.buf)
  end,
})

-- completion
require("blink.cmp").setup({
  keymap = { preset = "enter" },
})

-- formatting
local format_on_save = { go = true, json = true }

require("conform").setup({
  formatters_by_ft = {
    go = { "gofmt" },
    json = { "fixjson" },
  },
  format_on_save = function(buf)
    if format_on_save[vim.bo[buf].filetype] then
      return { timeout_ms = 2000, lsp_format = "never" }
    end
  end,
})

-- telescope
local telescope = require("telescope")
telescope.setup({
  extensions = {
    file_browser = {
      theme = "ivy",
      hijack_netrw = true,
    },
  },
})
telescope.load_extension("file_browser")

-- statusline
require("lualine").setup({
  options = {
    theme = "auto",
    component_separators = { left = "}", right = "{" },
    section_separators = { left = "", right = "" },
  },
})
