#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! node -e "process.exit(+process.versions.node.split('.')[0]>=24?0:1)"; then
  echo "请先安装 Node.js 24，再打开此文件。"
  read -r -p '按回车结束'
  exit 1
fi
if [ -z "${ADMIN_EMAIL:-}" ]; then
  read -r -p "请输入管理员邮箱: " ADMIN_EMAIL
fi
: "${ADMIN_EMAIL:?请设置管理员邮箱}"
export ADMIN_EMAIL
export ADMIN_NAME="${ADMIN_NAME:-店长}"
export HOST=127.0.0.1 PORT=3077
export APP_ORIGIN="http://127.0.0.1:3077"
echo "管理员账号 $ADMIN_EMAIL ，第一次登录密码与账号相同。改密后请用新密码。"
echo "请保持本窗口开启。按 Control + C 可以停止服务。"
if command -v open >/dev/null && [ "$(uname)" = Darwin ]; then
  (sleep 1; open "$APP_ORIGIN") &
fi
exec node server.js
