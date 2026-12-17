local map = vim.keymap.set

-- move lines
map("n", "J", ":m .+1<CR>==", { silent = true })
map("n", "K", ":m .-2<CR>==", { silent = true })
map("v", "J", ":m '>+1<CR>gv=gv", { silent = true })
map("v", "K", ":m '<-2<CR>gv=gv", { silent = true })

-- tabs
map("n", "<S-w>", "<cmd>tabclose<CR>")

-- telescope
map("n", "<leader>ff", "<cmd>Telescope find_files<CR>")
map("n", "<leader>fg", "<cmd>Telescope live_grep<CR>")
map("n", "<leader>fb", "<cmd>Telescope buffers<CR>")
map("n", "<leader>fh", "<cmd>Telescope help_tags<CR>")
map("n", "<leader>b", "<cmd>Telescope file_browser<CR>")

-- diagnostics
map("n", "<space>e", vim.diagnostic.open_float)
map("n", "<space>q", vim.diagnostic.setloclist)
map("n", "[d", function()
  vim.diagnostic.jump({ count = -1, float = true })
end)
map("n", "]d", function()
  vim.diagnostic.jump({ count = 1, float = true })
end)
