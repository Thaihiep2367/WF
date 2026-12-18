# ☁️ HƯỚNG DẪN DEPLOY WORD FARM PIXEL 2D LÊN ORACLE CLOUD VPS

> **Kiến trúc Production (1 lệnh chạy cả 4 dịch vụ bằng Docker):**
> - **Nginx (`frontend`, cổng `80`):** Phục vụ giao diện React+Vite tĩnh siêu nhẹ + nén Gzip + cache 30 ngày cho sprite/âm thanh + Reverse Proxy `/api/*` → Backend (chung origin, không lỗi CORS).
> - **ASP.NET Core 10 (`backend`, nội bộ `5055`):** API + JWT + Tự động khởi tạo bảng, 100 từ vựng & tài khoản mẫu `thaihiep / hiep123`.
> - **PostgreSQL 16 (`postgres`, nội bộ `5432`):** Lưu dữ liệu bền vững bằng Docker Volume `wordfarm_pgdata` (KHÔNG mở cổng ra Internet).
> - **Redis 7 (`redis`, nội bộ `6379`):** Cache tốc độ cao (KHÔNG mở cổng ra Internet).
> - **Tương thích 100%** cả **ARM64 (`VM.Standard.A1.Flex` Always Free)** lẫn **AMD64 (`VM.Standard.E2.1.Micro`)**!

---

## Bước 1 — Tạo VPS trên Oracle Cloud (Khuyên dùng Always Free ARM64)
1. Vào **Oracle Cloud Console → Compute → Instances → Create Instance**.
2. **Image:** `Canonical Ubuntu 22.04` hoặc `Ubuntu 24.04`.
3. **Shape (Khuyên dùng):** `Ampere VM.Standard.A1.Flex` (**2–4 OCPU, 12–24 GB RAM**, miễn phí trọn đời!).
   - *(Nếu dùng máy AMD `E2.1.Micro` 1 GB RAM, nên tạo thêm 2–4 GB Swap trước khi build Docker).*
4. **Networking:** Chọn tạo Public IPv4 (`Assign a public IPv4 address`).
5. **SSH Keys:** Tải file khóa `.key` về máy để kết nối SSH (`ssh -i <file.key> ubuntu@<PUBLIC_IP>`).

---

## Bước 2 — Mở Tường Lửa 2 Lớp (Bắt Buộc Trên Oracle Cloud!)

### Lớp 1: Trên giao diện web Oracle Cloud Console
1. Mở trang chi tiết Instance → bấm vào tên **Subnet** → bấm vào **Default Security List**.
2. Chọn **Ingress Rules → Add Ingress Rules**, thêm 2 rule sau:
   - **HTTP:** Source CIDR `0.0.0.0/0` • IP Protocol `TCP` • Destination Port Range `80`
   - **HTTPS (nếu sau này gắn tên miền):** Source CIDR `0.0.0.0/0` • IP Protocol `TCP` • Destination Port Range `443`

### Lớp 2: Bên trong Ubuntu VPS (mở `iptables` mặc định của Oracle)
SSH vào VPS và chạy:
```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

---

## Bước 3 — Cài Docker & Docker Compose trên Ubuntu VPS
Chạy đúng 1 cụm lệnh sau:
```bash
sudo apt update && sudo apt install -y ca-certificates curl git
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
newgrp docker
docker --version && docker compose version
```

---

## Bước 4 — Đưa Mã Nguồn Lên VPS & Tạo File Môi Trường `.env.prod`

### Cách A: Clone từ GitHub (khuyên dùng)
```bash
git clone <URL_REPO_CUA_BAN> wordfarm
cd wordfarm/FaC
```
*(Hoặc Cách B: Nén thư mục `FaC` — **bỏ qua** `node_modules`, `bin`, `obj`, `PackMoi` — rồi `scp` lên VPS).*

### Tạo file `.env.prod` & đổi mật khẩu thật:
```bash
cp .env.prod.example .env.prod
nano .env.prod
```
Sửa tối thiểu 2 dòng trong `.env.prod`:
- `POSTGRES_PASSWORD=...` *(mật khẩu mạnh bất kỳ)*
- `JWT_SECRET=...` *(chuỗi ngẫu nhiên dài ít nhất 32 ký tự — có thể tạo nhanh bằng `openssl rand -base64 48`)*

---

## Bước 5 — Khởi Chạy Toàn Bộ Hệ Thống (1 Lệnh Duy Nhất!)
```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
```
*(Lần đầu build FrontEnd + BackEnd mất khoảng 2–4 phút; các lần sau rất nhanh nhờ Docker cache).*

### Kiểm tra trạng thái & log:
```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f backend
```
Mở trình duyệt truy cập:
- **Game Web:** `http://<PUBLIC_IP_VPS>`
- **Swagger API:** `http://<PUBLIC_IP_VPS>/swagger`
- **Tài khoản test Full có sẵn:** `thaihiep` / `hiep123` (hoặc đăng ký tài khoản mới trực tiếp trên web!).

---

## Bước 6 — (Tùy Chọn) Gắn Tên Miền + HTTPS Miễn Phí Tự Động Bằng Caddy
Nếu bạn có tên miền (vd `wordfarm.yourdomain.com`) đã trỏ bản ghi `A` về `<PUBLIC_IP_VPS>`:
1. Trong `.env.prod`, đổi `APP_PORT=8080` rồi chạy lại:
   ```bash
   docker compose --env-file .env.prod -f docker-compose.prod.yml up -d
   ```
2. Cài Caddy trên host Ubuntu:
   ```bash
   sudo apt install -y caddy
   echo -e "wordfarm.yourdomain.com {\n    reverse_proxy 127.0.0.1:8080\n}" | sudo tee /etc/caddy/Caddyfile
   sudo systemctl reload caddy
   ```
   Caddy sẽ tự xin chứng chỉ SSL Let's Encrypt miễn phí và tự gia hạn mãi mãi!

---

## 📌 Các Lệnh Quản Trị Thường Dùng Trên VPS
- **Cập nhật phiên bản game mới sau khi `git pull`:**
  ```bash
  git pull
  docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
  ```
- **Sao lưu dữ liệu PostgreSQL:**
  ```bash
  docker exec wordfarm_pg pg_dump -U postgres wordfarm_db > backup_$(date +%F).sql
  ```
- **Tắt hệ thống (vẫn giữ nguyên dữ liệu DB):**
  ```bash
  docker compose -f docker-compose.prod.yml down
  ```
