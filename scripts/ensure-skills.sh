#!/bin/sh
# Restore the agent skills from skills-lock.json when any is missing (a fresh clone or cloud session).
# Run by Claude Code's SessionStart hook (.claude/settings.json); quiet when all are installed.
cd "$(dirname "$0")/.." || exit 0
missing=$(node -e 'for (const s of Object.keys(require("./skills-lock.json").skills)) {
  if (!require("fs").existsSync(`.claude/skills/${s}/SKILL.md`)) console.log(s) }')
[ -z "$missing" ] && exit 0
echo "restoring agent skills: $(echo $missing)"
npx -y skills install -y >/dev/null 2>&1 && git checkout -q -- skills-lock.json 2>/dev/null
exit 0
