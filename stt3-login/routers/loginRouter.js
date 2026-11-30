
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { login } from '../controllers/loginController.js';

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const loginView = path.resolve(__dirname, '../views/login.ejs');

// Hien thi trang dang nhap
router.get('/login', (req, res) => {
    res.render(loginView, {
        error: null
    });
});

// Xu ly dang nhap
router.post('/login', login);

export default router;
