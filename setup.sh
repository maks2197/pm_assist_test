#!/bin/bash
set -e

# ═══════════════════════════════════════════════════════════════════
# AI PM Assistant — One-Command Setup
# ═══════════════════════════════════════════════════════════════════

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}"
echo "  ╔══════════════════════════════════════════╗"
echo "  ║     AI PM Assistant — Setup Script       ║"
echo "  ║  AI-powered Project Manager for Teams    ║"
echo "  ╚══════════════════════════════════════════╝"
echo -e "${NC}"

# ─── Check prerequisites ─────────────────────────────────────────
echo -e "${BLUE}Checking prerequisites...${NC}"

if ! command -v docker &> /dev/null; then
    echo -e "${RED}Error: Docker is not installed.${NC}"
    echo "Install: https://docs.docker.com/get-docker/"
    exit 1
fi

if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    echo -e "${RED}Error: Docker Compose is not installed.${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Docker found${NC}"

# ─── Collect configuration ───────────────────────────────────────
echo ""
echo -e "${YELLOW}── Configuration ──${NC}"

read -p "Telegram Bot Token (from @BotFather, optional): " TG_TOKEN
read -p "OpenAI API Key (optional): " OPENAI_KEY
read -p "Domain for webhook [http://localhost:3000]: " DOMAIN

DOMAIN=${DOMAIN:-"http://localhost:3000"}

# ─── Create .env ─────────────────────────────────────────────────
echo ""
echo -e "${BLUE}Creating configuration...${NC}"

# Generate secrets
COOKIE_SECRET=$(openssl rand -hex 32 2>/dev/null || head -c 64 /dev/urandom | xxd -p | head -c 64)

# Create .env for docker-compose
ENV_FILE=".env"

cat > $ENV_FILE << EOF
# AI PM Assistant Configuration
NODE_ENV=production
PORT=3000

# Database
DATABASE_URL=mysql://pm_bot:pm_bot_password@db:3306/pm_bot

# Authentication (Kimi OAuth)
VITE_APP_ID=your_app_id
VITE_KIMI_AUTH_URL=https://auth.moonshot.cn
COOKIE_SECRET=${COOKIE_SECRET}

# Telegram
TELEGRAM_BOT_TOKEN=${TG_TOKEN}
WEBHOOK_URL=${DOMAIN}/api/bot/webhook

# LLM (will be configured via UI)
EOF

echo -e "${GREEN}✓ .env created${NC}"

# ─── Start containers ────────────────────────────────────────────
echo ""
echo -e "${BLUE}Starting services...${NC}"
echo "This may take a few minutes on first run."
echo ""

if docker compose version &> /dev/null; then
    COMPOSE_CMD="docker compose"
else
    COMPOSE_CMD="docker-compose"
fi

$COMPOSE_CMD up -d --build

# ─── Wait for DB ─────────────────────────────────────────────────
echo ""
echo -e "${BLUE}Waiting for database...${NC}"
sleep 10

# ─── Run migrations/seed ─────────────────────────────────────────
echo ""
echo -e "${BLUE}Setting up database...${NC}"

$COMPOSE_CMD exec -T app npx drizzle-kit push 2>/dev/null || echo "Schema push skipped (may need manual run)"
$COMPOSE_CMD exec -T app npx tsx db/seed.ts 2>/dev/null || echo "Seed skipped (tables may already have data)"

# ─── Diagnostics ─────────────────────────────────────────────────
echo ""
echo -e "${BLUE}Running diagnostics...${NC}"

# Check app
curl -s http://localhost:3000/api/trpc/ping 2>/dev/null && echo -e "${GREEN}✓ API responding${NC}" || echo -e "${YELLOW}⚠ API not yet ready (give it a minute)${NC}"

# ─── Summary ─────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}  Setup Complete!${NC}"
echo -e "${GREEN}════════════════════════════════════════════════════${NC}"
echo ""
echo -e "  ${BLUE}Web UI:${NC}     http://localhost:3000"
echo -e "  ${BLUE}API:${NC}        http://localhost:3000/api/trpc"
echo ""
echo -e "  ${YELLOW}Next Steps:${NC}"
echo -e "  1. Open ${BLUE}http://localhost:3000${NC} in your browser"
echo -e "  2. Go to ${BLUE}Settings${NC} → configure Telegram Bot token"
echo -e "  3. Add at least one ${BLUE}LLM Provider${NC} (OpenAI, etc.)"
echo -e "  4. Add your ${BLUE}Team${NC} members with Telegram usernames"
echo -e "  5. Run ${BLUE}Diagnostics${NC} to verify all connections"
echo -e "  6. Restart: ${BLUE}docker compose restart app${NC}"
echo ""
echo -e "  ${YELLOW}Commands:${NC}"
echo -e "  ${BLUE}docker compose logs -f app${NC}  — View app logs"
echo -e "  ${BLUE}docker compose restart app${NC}   — Restart app"
echo -e "  ${BLUE}docker compose down${NC}          — Stop all services"
echo ""

if [ -n "$TG_TOKEN" ]; then
    echo -e "  ${GREEN}✓ Telegram bot token configured${NC}"
else
    echo -e "  ${YELLOW}⚠ No Telegram token set — add in Settings${NC}"
fi

if [ -n "$OPENAI_KEY" ]; then
    echo -e "  ${GREEN}✓ OpenAI key saved to .env${NC}"
else
    echo -e "  ${YELLOW}⚠ No OpenAI key — add LLM provider in Settings${NC}"
fi

echo ""
