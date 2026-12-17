-- server name (as in nvim-lspconfig) -> binary it needs.
-- Servers are only enabled if the binary is on your PATH.
local servers = {
  eslint = "vscode-eslint-language-server",
  gopls = "gopls",
  jsonls = "vscode-json-language-server",
  pyright = "pyright-langserver",
  rust_analyzer = "rust-analyzer",
  ts_ls = "typescript-language-server",
}

vim.lsp.config("gopls", {
  settings = { gopls = { usePlaceholders = true } },
})

for server, bin in pairs(servers) do
  if vim.fn.executable(bin) == 1 then
    vim.lsp.enable(server)
  end
end

local group = vim.api.nvim_create_augroup("lsp_config", {})

vim.api.nvim_create_autocmd("LspAttach", {
  group = group,
  callback = function(ev)
    local map = function(lhs, rhs, desc)
      -- nowait: otherwise `gr` waits for the built-in grr/grn/gra mappings
      vim.keymap.set("n", lhs, rhs, { buffer = ev.buf, nowait = true, desc = desc })
    end

    map("gD", vim.lsp.buf.declaration, "Go to declaration")
    map("gd", vim.lsp.buf.definition, "Go to definition")
    map("K", vim.lsp.buf.hover, "Hover")
    map("gi", vim.lsp.buf.implementation, "Go to implementation")
    map("gr", vim.lsp.buf.references, "References")
    map("<C-k>", vim.lsp.buf.signature_help, "Signature help")
    map("<space>wa", vim.lsp.buf.add_workspace_folder, "Add workspace folder")
    map("<space>wr", vim.lsp.buf.remove_workspace_folder, "Remove workspace folder")
    map("<space>wl", function()
      print(vim.inspect(vim.lsp.buf.list_workspace_folders()))
    end, "List workspace folders")
    map("<space>D", vim.lsp.buf.type_definition, "Type definition")
    map("<space>rn", vim.lsp.buf.rename, "Rename")
    map("<space>ca", vim.lsp.buf.code_action, "Code action")
    map("<space>f", function()
      require("conform").format({ async = true, lsp_format = "fallback" })
    end, "Format")
  end,
})

-- ESLint: apply all auto-fixes on save
vim.api.nvim_create_autocmd("BufWritePre", {
  group = group,
  callback = function(ev)
    local client = vim.lsp.get_clients({ bufnr = ev.buf, name = "eslint" })[1]
    if not client then
      return
    end
    client:request_sync("workspace/executeCommand", {
      command = "eslint.applyAllFixes",
      arguments = {
        {
          uri = vim.uri_from_bufnr(ev.buf),
          version = vim.lsp.util.buf_versions[ev.buf],
        },
      },
    }, 3000, ev.buf)
  end,
})
