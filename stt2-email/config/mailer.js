import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

export async function verifyMailer() {
    try {
        await transporter.verify();
        console.log('Ket noi email thanh cong!');
        return true;
    } catch (error) {
        console.error('Loi ket noi email:', error.message);
        return false;
    }
}

export async function sendEmail(to, subject, html) {
    try {
        await transporter.sendMail({
            from: `"Bus Ticket Booking" <${process.env.EMAIL_USER}>`,
            to,
            subject,
            html
        });

        console.log('Gui email thanh cong!');
        return true;
    } catch (error) {
        console.error('Loi gui email:', error.message);
        return false;
    }
}

export default transporter;