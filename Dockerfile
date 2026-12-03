# ==============================================================================
# Stage 1: Chuẩn hóa dữ liệu .docx sang JSON (Python Alpine - không cần thư viện ngoài)
# ==============================================================================
FROM python:3.12-alpine AS data-prep
WORKDIR /data-workspace

COPY scripts/ ./scripts/
COPY *.docx ./
COPY public/ ./public/

RUN if [ -f "scripts/parse_docx.py" ]; then python3 scripts/parse_docx.py; fi

# ==============================================================================
# Stage 2: Build Frontend SPA (React + TypeScript + Vite)
# ==============================================================================
FROM node:22-alpine AS builder
WORKDIR /app

# Cài đặt dependencies tối ưu bộ nhớ đệm Docker layer
COPY package*.json ./
RUN if [ -f "package-lock.json" ]; then npm ci; else npm install; fi

# Sao chép mã nguồn và dữ liệu JSON đã chuẩn hóa từ Stage 1
COPY . .
COPY --from=data-prep /data-workspace/public/ ./public/

RUN npm run build

# ==============================================================================
# Stage 3: Production Web Server (Nginx Alpine siêu nhẹ ~45MB)
# ==============================================================================
FROM nginx:1.27-alpine AS production

# Cấu hình Nginx hỗ trợ SPA routing, UTF-8 và nén Gzip cho ngân hàng câu hỏi JSON
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Sao chép bản build tĩnh từ Stage 2
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:80/ > /dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
