#!/bin/zsh
# Double-click to run the website on this Mac. Close the window to stop it.
cd "$(dirname "$0")"
(sleep 5; open "http://localhost:4322") &
/usr/bin/ruby serve.rb
