source /usr/share/cachyos-fish-config/cachyos-config.fish

# overwrite greeting
# potentially disabling fastfetch
#function fish_greeting
#    # smth smth
#end

alias ll 'eza -alF --color=auto --group-directories-first --icons=auto'
alias k kubectl

if type -q zoxide
    zoxide init fish | source
end
