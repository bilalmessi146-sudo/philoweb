#!/usr/bin/env bash
# One-time preparation for a fresh Ubuntu server (Oracle Cloud / Google Cloud).
# Usage: sudo bash scripts/server-setup.sh
set -euo pipefail

if ! command -v docker >/dev/null 2>&1; then
  echo "Installing Docker..."
  curl -fsSL https://get.docker.com | sh
  usermod -aG docker "${SUDO_USER:-$USER}" || true
  echo "Docker installed."
else
  echo "Docker is already installed."
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "Installing the Docker Compose plugin..."
  apt-get update
  apt-get install -y docker-compose-plugin
fi

# Oracle Ubuntu images ship with iptables rules that drop web traffic even when
# the cloud security list is open. Insert ACCEPT rules before the REJECT rule.
if [ -f /etc/iptables/rules.v4 ]; then
  DEBIAN_FRONTEND=noninteractive apt-get install -y iptables-persistent >/dev/null 2>&1 || true
  iptables -C INPUT -p tcp --dport 80 -j ACCEPT 2>/dev/null || \
    iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
  iptables -C INPUT -p tcp --dport 443 -j ACCEPT 2>/dev/null || \
    iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
  netfilter-persistent save || true
fi

echo
echo "Done. Log out and back in once so the docker group applies, then:"
echo "  cd philo-corrector"
echo "  cp .env.production.example .env"
echo "  nano .env"
echo "  docker compose up -d --build"
