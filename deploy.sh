#!/bin/bash
TS=$(date +%s)
sed -i "s/live_leaflet_map\.js\(\?v=[0-9]*\)\?/live_leaflet_map.js?v=$TS/g" public/customer.html public/control.html 2>/dev/null
node -c public/live_leaflet_map.js && node -c server.js && git add . && git commit -m "Update Peepip Travel features (v$TS)" && git push
