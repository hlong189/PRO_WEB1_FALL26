
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Hien thi giao dien Dashboard Staff
export function showStaffDashboard(req, res) {
    res.render(
        path.resolve(__dirname, '../views/staff-dashboard.ejs'),
        {
            full_name: req.session.user.full_name
        }
    );
}

// Hien thi giao dien Dashboard Admin
export function showAdminDashboard(req, res) {
    res.render(
        path.resolve(__dirname, '../views/admin-dashboard.ejs'),
        {
            full_name: req.session.user.full_name
        }
    );
}
