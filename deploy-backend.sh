#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

BUNDLE=".deploy/malique-backend"
rm -rf "$BUNDLE"; mkdir -p "$BUNDLE"

# 1) Promote apps/api to the bundle root (this already has NO src/app.ts)
git archive --format=tar -o app.tar main apps/api
mkdir -p _stage && tar -xf app.tar -C _stage
cp -R _stage/apps/api/. "$BUNDLE"/
rm -rf _stage app.tar
rm -rf "$BUNDLE/.vercel"; rm -f "$BUNDLE/.env" "$BUNDLE/.env.local"

# 2) Copy Prisma schema into the app
mkdir -p "$BUNDLE/prisma"
git archive --format=tar -o schema.tar main packages/database/prisma/schema.prisma
mkdir -p _stage2 && tar -xf schema.tar -C _stage2
cp _stage2/packages/database/prisma/schema.prisma "$BUNDLE/prisma/schema.prisma"
rm -rf _stage2 schema.tar

# 3) Standalone package.json (drop @malique/*, build from local prisma/)
node -e '
const fs=require("fs");const f="'$BUNDLE'/package.json";
const p=JSON.parse(fs.readFileSync(f,"utf8"));
for(const s of ["dependencies","devDependencies"]){if(p[s]){for(const k of Object.keys(p[s])){if(k.startsWith("@malique/"))delete p[s][k];}}}
p.scripts.build="prisma generate && nest build";
p.scripts.start="nest start";
p.scripts["start:prod"]="node dist/main";
fs.writeFileSync(f,JSON.stringify(p,null,2)+"\n");
'

# 4) vercel.json
printf '{\n  "$schema": "https://openapi.vercel.sh/vercel.json",\n  "buildCommand": "npm run build"\n}\n' > "$BUNDLE/vercel.json"

# 5) Link to the existing Vercel project so `vercel deploy` targets malique-backend
mkdir -p "$BUNDLE/.vercel"
printf '{\n  "projectId": "prj_38ZCXwLwwoHNsuUAbrs1z0TsogMM",\n  "orgId": "team_3esF9pi4UOF0S7yPBDTMVKOY",\n  "projectName": "malique-backend"\n}\n' > "$BUNDLE/.vercel/project.json"

echo "=== pre-deploy checks ==="
test -f "$BUNDLE/src/app.ts" && echo "ERROR app.ts present" || echo "OK no src/app.ts"
grep -q "app.listen" "$BUNDLE/src/main.ts" && echo "OK main.ts calls listen"
echo "=== deploying to production ==="
( cd "$BUNDLE" && npx --yes vercel deploy --prod --yes 2>&1 | tail -25 )
