#!/usr/bin/env bash
# =============================================================================
#  Acknowledger First — beta website deploy (CloudPanel, static site)
#  Domain : beta.acknowledgerfirst.com
#  Repo   : acknowledgerbetawebsite1 (GitHub)
#
#  Usage (on the server, as root or with sudo):
#     sudo bash deploy.sh             # first run sets everything up, later runs update
#     sudo bash deploy.sh rollback    # go back to the previous release
#     sudo bash deploy.sh status      # show what's live
#
#  First run does:
#    1. creates the CloudPanel static site (if it doesn't exist yet)
#    2. creates a read-only deploy key and asks you to add it to GitHub (private repos)
#    3. pulls the repo, publishes it, keeps the last 5 releases for rollback
#    4. installs the Let's Encrypt certificate (once DNS points to this server)
# =============================================================================
set -euo pipefail

# ---------- settings (edit if needed) ----------
DOMAIN="${DOMAIN:-beta.acknowledgerfirst.com}"
SITE_USER="${SITE_USER:-acknbeta}"                      # CloudPanel site user (used only if the site is created by this script)
GH_OWNER="${GH_OWNER:-sharathwamshi}"
GH_REPO="${GH_REPO:-acknowledgerbetawebsite1}"
BRANCH="${BRANCH:-main}"
KEEP_RELEASES="${KEEP_RELEASES:-5}"
INSTALL_SSL="${INSTALL_SSL:-yes}"                         # yes | no
# -----------------------------------------------

c_g='\033[1;32m'; c_y='\033[1;33m'; c_r='\033[1;31m'; c_0='\033[0m'
ok(){ echo -e "${c_g}✔${c_0} $*"; }
info(){ echo -e "${c_y}➜${c_0} $*"; }
die(){ echo -e "${c_r}✖ $*${c_0}" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "Run with sudo:  sudo bash deploy.sh"
command -v git   >/dev/null || { info "Installing git";   apt-get update -qq && apt-get install -y -qq git; }
command -v rsync >/dev/null || { info "Installing rsync"; apt-get update -qq && apt-get install -y -qq rsync; }

# ---------- find (or create) the CloudPanel site ----------
find_site_user(){ for d in /home/*/htdocs/"$DOMAIN"; do [[ -d "$d" ]] && { basename "$(dirname "$(dirname "$d")")"; return; }; done; }
EXISTING_USER="$(find_site_user || true)"
if [[ -n "$EXISTING_USER" ]]; then
  SITE_USER="$EXISTING_USER"; ok "Found CloudPanel site $DOMAIN (user: $SITE_USER)"
else
  command -v clpctl >/dev/null || die "Site $DOMAIN not found and clpctl is missing. Create it in CloudPanel (Add Site → Static HTML) and run again."
  PASS="$(openssl rand -base64 18 | tr -dc 'A-Za-z0-9' | head -c 20)"
  info "Creating CloudPanel static site $DOMAIN (user: $SITE_USER)"
  clpctl site:add:static --domainName="$DOMAIN" --siteUser="$SITE_USER" --siteUserPassword="$PASS" >/dev/null
  echo "$PASS" > "/root/.${SITE_USER}-site-password"; chmod 600 "/root/.${SITE_USER}-site-password"
  ok "Site created. Site-user password saved in /root/.${SITE_USER}-site-password"
fi

HOME_DIR="/home/$SITE_USER"
DOCROOT="$HOME_DIR/htdocs/$DOMAIN"
APP_DIR="$HOME_DIR/beta-deploy"          # repo cache + releases live here, outside the web root
REPO_DIR="$APP_DIR/repo"
REL_DIR="$APP_DIR/releases"
KEY="$HOME_DIR/.ssh/${GH_REPO}_deploy"
SSH_HOST="github-${GH_REPO}"
as_site(){ sudo -u "$SITE_USER" -H bash -c "$*"; }

mkdir -p "$REL_DIR"; chown -R "$SITE_USER:$SITE_USER" "$APP_DIR"

# ---------- status / rollback ----------
publish(){   # $1 = release folder
  rsync -a --delete --exclude='.git' --exclude='deploy.sh' --exclude='.gitignore' --exclude='README.md' --exclude='.user.ini' "$1"/ "$DOCROOT"/
  chown -R "$SITE_USER:$SITE_USER" "$DOCROOT"
  find "$DOCROOT" -type d -exec chmod 755 {} +; find "$DOCROOT" -type f -exec chmod 644 {} +
  basename "$1" > "$APP_DIR/CURRENT"
}
case "${1:-deploy}" in
  status)
    echo "Live release : $(cat "$APP_DIR/CURRENT" 2>/dev/null || echo none)"
    echo "Releases     :"; ls -1t "$REL_DIR" 2>/dev/null | sed 's/^/  /'; exit 0;;
  rollback)
    CUR="$(cat "$APP_DIR/CURRENT" 2>/dev/null || true)"
    PREV="$(ls -1t "$REL_DIR" | grep -vx "$CUR" | head -1 || true)"
    [[ -n "$PREV" ]] || die "No earlier release to roll back to."
    publish "$REL_DIR/$PREV"; ok "Rolled back to $PREV"; exit 0;;
  deploy) ;;
  *) die "Unknown command: $1  (use: deploy | rollback | status)";;
esac

# ---------- git access: public via HTTPS, private via deploy key ----------
HTTPS_URL="https://github.com/$GH_OWNER/$GH_REPO.git"
SSH_URL="git@$SSH_HOST:$GH_OWNER/$GH_REPO.git"
if [[ -n "${REPO_URL_OVERRIDE:-}" ]]; then
  REPO_URL="$REPO_URL_OVERRIDE"; ok "Using repo $REPO_URL"
elif as_site "git ls-remote --exit-code '$HTTPS_URL' '$BRANCH'" >/dev/null 2>&1 </dev/null; then
  REPO_URL="$HTTPS_URL"; ok "Repo is reachable over HTTPS"
else
  REPO_URL="$SSH_URL"
  if [[ ! -f "$KEY" ]]; then
    info "Repo is private: creating a read-only deploy key"
    as_site "mkdir -p ~/.ssh && chmod 700 ~/.ssh && ssh-keygen -q -t ed25519 -N '' -C '$DOMAIN deploy' -f '$KEY'"
    as_site "touch ~/.ssh/config && chmod 600 ~/.ssh/config"
    grep -q "Host $SSH_HOST" "$HOME_DIR/.ssh/config" || cat >> "$HOME_DIR/.ssh/config" <<EOF

Host $SSH_HOST
  HostName github.com
  User git
  IdentityFile $KEY
  IdentitiesOnly yes
EOF
    as_site "ssh-keyscan -t ed25519 github.com >> ~/.ssh/known_hosts 2>/dev/null"
  fi
  if ! as_site "git ls-remote --exit-code '$SSH_URL' '$BRANCH'" >/dev/null 2>&1 </dev/null; then
    echo; echo "------------------------------------------------------------------"
    echo " Add this key in GitHub → $GH_OWNER/$GH_REPO → Settings → Deploy keys"
    echo " (title: $DOMAIN, leave 'Allow write access' unticked):"; echo
    cat "$KEY.pub"; echo
    echo " Then run:  sudo bash deploy.sh"
    echo "------------------------------------------------------------------"; exit 0
  fi
  ok "Deploy key works"
fi

# ---------- fetch & build a release ----------
if [[ -d "$REPO_DIR/.git" ]]; then
  as_site "cd '$REPO_DIR' && git remote set-url origin '$REPO_URL' && git fetch -q --depth 1 origin '$BRANCH' && git reset -q --hard FETCH_HEAD && git clean -qfd"
else
  as_site "git clone -q --depth 1 --branch '$BRANCH' '$REPO_URL' '$REPO_DIR'"
fi
SHA="$(as_site "cd '$REPO_DIR' && git rev-parse --short HEAD")"
MSG="$(as_site "cd '$REPO_DIR' && git log -1 --pretty=%s")"
REL="$(date +%Y%m%d-%H%M%S)-$SHA"
[[ -f "$REPO_DIR/index.html" ]] || die "index.html not found in the repo — refusing to publish."
as_site "mkdir -p '$REL_DIR/$REL' && cd '$REPO_DIR' && git archive HEAD | tar -x -C '$REL_DIR/$REL'"
publish "$REL_DIR/$REL"
ok "Published $SHA — $MSG"

# keep only the newest releases
ls -1t "$REL_DIR" | tail -n +$((KEEP_RELEASES+1)) | while read -r old; do rm -rf "${REL_DIR:?}/$old"; done

# ---------- SSL ----------
if [[ "$INSTALL_SSL" == "yes" ]] && command -v clpctl >/dev/null; then
  SERVER_IP="$(curl -fsS4 --max-time 5 https://api.ipify.org || true)"
  DNS_IP="$(getent ahostsv4 "$DOMAIN" | awk 'NR==1{print $1}' || true)"
  if [[ -n "$DNS_IP" && "$DNS_IP" == "$SERVER_IP" ]]; then
    if [[ ! -f "$APP_DIR/.ssl-done" ]]; then
      info "Installing Let's Encrypt certificate"
      if clpctl lets-encrypt:install:certificate --domainName="$DOMAIN" >/dev/null 2>&1; then touch "$APP_DIR/.ssl-done"; ok "SSL installed"
      else info "SSL not installed yet — try again later or use CloudPanel → SSL/TLS"; fi
    fi
  else
    info "Skipping SSL: $DOMAIN points to '${DNS_IP:-nothing}', this server is '${SERVER_IP:-unknown}'. Add the DNS A record and run again."
  fi
fi

# ---------- check ----------
CODE="$(curl -s -o /dev/null -w '%{http_code}' -H "Host: $DOMAIN" http://127.0.0.1/ || true)"
[[ "$CODE" =~ ^(200|301|302|308)$ ]] && ok "Server answers for $DOMAIN (HTTP $CODE)" || info "Local check returned HTTP $CODE — open https://$DOMAIN to confirm"
echo; ok "Live: https://$DOMAIN   (release $REL)"
echo "   Update later : sudo bash deploy.sh"
echo "   Roll back    : sudo bash deploy.sh rollback"
