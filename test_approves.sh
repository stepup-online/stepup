#!/usr/bin/expect -f
spawn pnpm approve-builds
expect "Choose which packages to build"
send "a\r"
expect eof
