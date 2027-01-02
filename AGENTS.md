<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Test passwords

Passwords are never written in the repository. Read them from these files, and never print them:

- Local stack: `.secrets/test_admin_password` (ignored by git). It belongs to the local admin account only.
- Preview: `~/.config/roadkeeper/preview_admin_password`, for `chair-preview-test@example.com`. Do not reset it.

## AWS credentials

When AWS credentials expire, ask the user to run `aws login --profile roadkeeper` (region eu-north-1). Do not try to log in yourself.

## Blocked commands

If a hook or a permission blocks a command, stop and ask the user. Do not reach the same result another way (another tool, a wrapper, a script, a different interpreter).
