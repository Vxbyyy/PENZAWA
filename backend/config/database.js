const path = require('path');
const mysql = require('mysql2/promise');

require('dotenv').config({
    path: path.join(__dirname, '..', '.env')
});

// Membuat connection pool berbasis Promise.
const db = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'sistem_wakaf',
    port: Number(process.env.DB_PORT) || 3306,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4'
});

// Ekspor langsung objek pool.
module.exports = db;