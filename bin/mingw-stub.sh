#!/bin/sh
# Stands in for a mingw tool during kit check-windows: creates the output file it was asked for.
while [ $# -gt 0 ]; do
  case "$1" in
    -o | --output) shift; : > "$1" ;;
    --output=*) : > "${1#--output=}" ;;
    *.a) : > "$1" ;;
  esac
  shift
done
