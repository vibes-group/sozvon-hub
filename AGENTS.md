# sozvon-hub

Self-hosted video calls through one-time room links. See [README.md](README.md) for setup.

Add a rule here only when an agent makes a mistake on clean code and a better name, type,
structure, lint rule, hook or test cannot prevent it. Don't repeat what the code, manifests
or `README.md` already say.

## Documentation

- Keep `README.md` short. Introduce the project, point to requirements and ADRs, and cover what
  the code and manifests don't show, such as external services, environment variables and deployment.
- Keep each fact in one place and link to it elsewhere. Update docs in the same commit as the behavior.
- Document the current state. Keep plans, history, TODOs on shipped features, model names and
  personal tools or workflows out of project docs.

## Code and dependencies

- Ask before adding fields, values or behavior outside the requirements or specs.
- Check built-ins and installed packages first. Pin versions exactly, container images by digest
  and GitHub Actions by commit SHA.
- Adopt releases at least 7 days old, including transitive dependencies. Use younger releases
  only to fix an actively exploited vulnerability or with explicit owner approval.

## Security and git

- Treat the repository, commits, issues and PRs as visible beyond you. Keep secrets, `.env`
  contents, credentials, personal data, private notes, dotfiles and agent config out of them.
  Use `~` or relative paths for home paths and placeholders or env config for real hosts,
  IP addresses and domains.
- Use English for code, docs and commits. Follow conventional commits (`feat:`, `fix:`,
  `docs:`, `refactor:`, `chore:`).

## Product voice

- Write clear, restrained Russian UI copy that readers can understand without English.
  Use labels such as «Создать комнату», «Войти» and «Настройки».

## Architecture

- Embed the str0m WebRTC SFU in the Rust server and use JSON over WebSocket for signaling.
  Support Opus audio with RNNoise, camera video and screen sharing.
- Registration requires an invite from an existing user. Only registered users can create
  rooms. Anyone with the room link can join as a guest. Rooms are ephemeral and links are one-time.

## Env naming

| Tier | Prefix |
| --- | --- |
| App-level | `APP_*` |
| Subsystem (≥2 vars) | `<DOMAIN>_*` (`AUTH_*`, `TURN_*`) |
| Infra context | No prefix (`IMAGE_TAG`, `PUBLIC_IP`) |

Name range pairs `<NAME>_MIN` and `<NAME>_MAX`. Required variables have no defaults and fail fast
on startup. Pass secrets only via environment variables and keep them out of logs.
