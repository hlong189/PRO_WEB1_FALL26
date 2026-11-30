
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const logoutView = path.resolve(__dirname, '../views/logout.ejs');

const successView = path.resolve(
    __dirname,
    '../views/logout-success.ejs'
);

// Hien thi giao dien dang xuat
export function showLogoutPage(req, res) {
    return res.render(logoutView);
}

// Hien thi giao dien dang xuat thanh cong
export function showLogoutSuccess(req, res) {
    return res.render(successView);
}
