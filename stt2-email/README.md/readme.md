
# STT 2 - Email Verification

## 1. Chuc nang

Xay dung chuc nang xac thuc email cho he thong Bus Ticket Booking.

## 2. Cac chuc nang chinh

- Tao token xac thuc ngau nhien.
- Ma hoa token bang SHA-256.
- Luu token vao PostgreSQL.
- Gui email xac thuc bang Nodemailer va Gmail.
- Tao duong link xac thuc tai khoan.
- Kiem tra token va thoi han su dung.
- Cap nhat trang thai tai khoan sau khi xac thuc.
- Hien thi ket qua xac thuc thanh cong hoac that bai.

## 3. Cong nghe su dung

- Node.js
- Express.js
- PostgreSQL
- Knex.js
- Nodemailer
- EJS
- Crypto

## 4. Cau truc thu muc

- config/mailer.js: Cau hinh gui email.
- controllers/emailController.js: Xu ly xac thuc email.
- routes/emailRoutes.js: Khai bao route xac thuc.
- views/email/verify-success.ejs: Giao dien thanh cong.
- views/email/verify-error.ejs: Giao dien that bai.

## 5. Database

Su dung cac bang co san trong he thong:

- users
- email_verifications

## 6. Cau hinh moi truong

Them cac bien sau vao file .env o thu muc goc:

EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
APP_URL=http://localhost:3000

Khong upload file .env len GitHub.

## 7. Luu y

Module nay can duoc tich hop voi chuc nang dang ky tai khoan STT 1
de gui email xac thuc sau khi nguoi dung dang ky thanh cong.
