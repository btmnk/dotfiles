vim.o.relativenumber = true
vim.o.timeout = true
vim.o.timeoutlen = 3000
vim.o.ttimeoutlen = 100
vim.o.completeopt = "menu,menuone,noselect"

vim.diagnostic.config({ virtual_text = true })

vim.api.nvim_create_autocmd("TextYankPost", {
  group = vim.api.nvim_create_augroup("highlight_yank", {}),
  callback = function()
    vim.hl.on_yank({ timeout = 40 })
  end,
})
