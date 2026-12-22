#!/usr/bin/env bash
# This step runs only in the main-branch GitHub Actions environment.
set -euo pipefail
: "${MPW_RELEASE_READ_KEY:?MPW release verification requires a read-only deploy key}"
: "${RUNNER_TEMP:?Missing runner temporary directory}"
read_key=$MPW_RELEASE_READ_KEY
unset MPW_RELEASE_READ_KEY
umask 077
export MPW_SSH_DIR
MPW_SSH_DIR="$(mktemp -d "$RUNNER_TEMP/mpw-check.XXXXXXXX")"
trap 'rm -rf -- "$MPW_SSH_DIR"' EXIT
printf '%s\n' "$read_key" > "$MPW_SSH_DIR/key"
unset read_key

# Public host key from https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints
printf '%s\n' 'github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl' > "$MPW_SSH_DIR/known_hosts"
cat > "$MPW_SSH_DIR/config" <<EOF
Host *
    HostName ssh.github.com
    Port 443
    HostKeyAlias github.com
    StrictHostKeyChecking yes
    GlobalKnownHostsFile /dev/null
    UserKnownHostsFile "$MPW_SSH_DIR/known_hosts"
    IdentitiesOnly yes
    IdentityAgent none
    IdentityFile "$MPW_SSH_DIR/key"
    BatchMode yes
    ConnectTimeout 20
EOF
export GIT_SSH_COMMAND='ssh -F "$MPW_SSH_DIR/config"'
export GIT_ALLOW_PROTOCOL=https:ssh GIT_TERMINAL_PROMPT=0
# Keep the published HTTPS URL and avoid writing credentials or redirects to git config.
export GIT_CONFIG_COUNT=1
export GIT_CONFIG_KEY_0='url.ssh://git@github.com/HeiTuz/MPW.git.insteadOf'
export GIT_CONFIG_VALUE_0='https://github.com/HeiTuz/MPW.git'
node scripts/check.mjs
