# syntax=docker/dockerfile:1
# Trang quản trị (Next.js, dạng standalone: chỉ chép đúng file cần chạy).
#   docker build -t remi-web .
# Image này không chứa cấu hình môi trường nào: ở production Caddy chuyển /api/* thẳng sang BE, nên một image chạy được mọi nơi.

FROM node:24-slim AS build
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1 CI=1
# Phiên bản pnpm lấy từ "packageManager" trong package.json.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install -g "$(node -p "require('./package.json').packageManager")" && pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /repo/.next/standalone ./
# Next.js không tự chép hai thư mục này vào bản standalone.
COPY --from=build /repo/.next/static ./.next/static
COPY --from=build /repo/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --start-interval=1s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.js"]
