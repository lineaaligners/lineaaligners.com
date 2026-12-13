#!/bin/sh
# Static build: copy files to public/ and write config.js from Vercel env vars.
set -e
rm -rf public && mkdir public
cp index.html app.js logo.svg icon.png public/
printf 'window.LINEA_CFG={url:%s,key:%s};\n' "\"$SB_URL\"" "\"$SB_KEY\"" > public/config.js
