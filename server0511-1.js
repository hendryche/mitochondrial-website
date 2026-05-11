/**
 * 线粒体家庭联盟 API 服务
 * 使用 SQLite 数据库存储数据
 *
 * 安装依赖：
 * npm init -y
 * npm install express better-sqlite3 cors helmet
 *
 * 运行：
 * node server.js
 */

const express = require('express');
const Database = require('better-sqlite3');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const dbPath = path.join(__dirname, 'data.db');
const db = new Database(dbPath);

// 安全中间件
app.use(helmet({
    contentSecurityPolicy: false  // 静态站点关闭CSP
}));

// CORS配置 - 允许所有来源用于本地调试
app.use(cors({
    origin: '*',
    credentials: false
}));

app.use(express.json({ limit: '10mb' }));

// 静态文件服务 - 允许直接访问 HTML 文件
app.use(express.static(__dirname, {
    index: ['index.html', 'admin-login.html'],
    setHeaders: function (res, path) {
        // 确保 HTML 文件不被缓存
        if (path.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
    }
}));

// 专门处理 admin 页面路由
app.get('/admin.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin.html'));
});

app.get('/admin-login.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin-login.html'));
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin.html'));
});

// 初始化数据库表
function initDatabase() {
    db.exec(`
        CREATE TABLE IF NOT EXISTS about_sections (
            id TEXT PRIMARY KEY,
            name_zh TEXT,
            name_en TEXT,
            blocks TEXT,
            sort_order INTEGER DEFAULT 0,
            created_at INTEGER DEFAULT (strftime('%s', 'now')),
            updated_at INTEGER DEFAULT (strftime('%s', 'now'))
        );
        
        CREATE TABLE IF NOT EXISTS disease_categories (
            id TEXT PRIMARY KEY,
            name_zh TEXT,
            name_en TEXT,
            sort_order INTEGER DEFAULT 0
        );
        
        CREATE TABLE IF NOT EXISTS disease_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT,
            title_zh TEXT,
            title_en TEXT,
            desc_zh TEXT,
            desc_en TEXT,
            content_zh TEXT,
            content_en TEXT,
            tags_zh TEXT,
            tags_en TEXT,
            created_at INTEGER DEFAULT (strftime('%s', 'now')),
            updated_at INTEGER DEFAULT (strftime('%s', 'now'))
        );
        
        CREATE TABLE IF NOT EXISTS news_categories (
            id TEXT PRIMARY KEY,
            name_zh TEXT,
            name_en TEXT,
            sort_order INTEGER DEFAULT 0
        );
        
        CREATE TABLE IF NOT EXISTS news_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT,
            title_zh TEXT,
            title_en TEXT,
            excerpt_zh TEXT,
            excerpt_en TEXT,
            content_zh TEXT,
            content_en TEXT,
            image TEXT,
            link TEXT,
            date TEXT,
            created_at INTEGER DEFAULT (strftime('%s', 'now')),
            updated_at INTEGER DEFAULT (strftime('%s', 'now'))
        );
        
        CREATE TABLE IF NOT EXISTS org_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            country TEXT,
            region TEXT,
            desc_zh TEXT,
            desc_en TEXT,
            email TEXT,
            website TEXT,
            logo TEXT,
            created_at INTEGER DEFAULT (strftime('%s', 'now')),
            updated_at INTEGER DEFAULT (strftime('%s', 'now'))
        );
        
        CREATE TABLE IF NOT EXISTS contacts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            email TEXT,
            phone TEXT,
            type TEXT,
            message TEXT,
            date TEXT,
            timestamp INTEGER,
            is_read INTEGER DEFAULT 0,
            created_at INTEGER DEFAULT (strftime('%s', 'now'))
        );
        
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT,
            updated_at INTEGER DEFAULT (strftime('%s', 'now'))
        );
        
        CREATE TABLE IF NOT EXISTS visit_stats (
            section_id TEXT PRIMARY KEY,
            count INTEGER DEFAULT 0,
            visitors TEXT,
            last_visit INTEGER,
            total INTEGER DEFAULT 0
        );
        
        CREATE TABLE IF NOT EXISTS admin_users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE,
            password TEXT,
            role TEXT DEFAULT 'admin',
            created_at INTEGER DEFAULT (strftime('%s', 'now'))
        );
    `);
    
    // 创建默认管理员账号 (密码: admin123)
    const adminExists = db.prepare('SELECT id FROM admin_users WHERE username=?').get('admin');
    if (!adminExists) {
        // 简单哈希，实际使用建议用bcrypt
        const passwordHash = Buffer.from('admin123').toString('base64');
        db.prepare('INSERT INTO admin_users (username, password) VALUES (?, ?)').run('admin', passwordHash);
        console.log('默认管理员账号已创建: admin / admin123');
    }
    
    console.log('✅ 数据库初始化完成');
}

initDatabase();

// ============ 中间件 ============
// 简化的认证中间件 - 允许所有 API 请求通过用于开发/内网使用
// 生产环境建议添加更严格的认证
const authMiddleware = (req, res, next) => {
    // 允许所有 API 请求通过
    if (req.path.startsWith('/api/')) {
        next();
    } else {
        next();
    }
};

app.use(authMiddleware);

// ============ 健康检查 ============
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: Date.now() });
});

// ============ 关于我们 API ============
app.get('/api/about', (req, res) => {
    try {
        const sections = db.prepare('SELECT * FROM about_sections ORDER BY sort_order').all();
        res.json(sections.map(s => ({...s, blocks: JSON.parse(s.blocks || '[]')})));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/about', (req, res) => {
    try {
        const { id, name_zh, name_en, blocks, sort_order } = req.body;
        db.prepare(`
            INSERT OR REPLACE INTO about_sections (id, name_zh, name_en, blocks, sort_order, updated_at)
            VALUES (?, ?, ?, ?, ?, strftime('%s', 'now'))
        `).run(id, name_zh, name_en, JSON.stringify(blocks || []), sort_order || 0);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/about/:id', (req, res) => {
    try {
        db.prepare('DELETE FROM about_sections WHERE id=?').run(req.params.id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============ 疾病科普 API ============
app.get('/api/diseases/categories', (req, res) => {
    try {
        const cats = db.prepare('SELECT * FROM disease_categories ORDER BY sort_order').all();
        res.json(cats);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/diseases/categories', (req, res) => {
    try {
        const { id, name_zh, name_en, sort_order } = req.body;
        db.prepare(`
            INSERT OR REPLACE INTO disease_categories (id, name_zh, name_en, sort_order)
            VALUES (?, ?, ?, ?)
        `).run(id, name_zh, name_en, sort_order || 0);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/diseases/categories/:id', (req, res) => {
    try {
        db.prepare('DELETE FROM disease_categories WHERE id=?').run(req.params.id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/diseases/items', (req, res) => {
    try {
        const items = db.prepare('SELECT * FROM disease_items ORDER BY created_at DESC').all();
        res.json(items.map(i => ({
            ...i,
            tags_zh: JSON.parse(i.tags_zh || '[]'),
            tags_en: JSON.parse(i.tags_en || '[]')
        })));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/diseases/items', (req, res) => {
    try {
        const { category, title_zh, title_en, desc_zh, desc_en, content_zh, content_en, tags_zh, tags_en } = req.body;
        const result = db.prepare(`
            INSERT INTO disease_items 
            (category, title_zh, title_en, desc_zh, desc_en, content_zh, content_en, tags_zh, tags_en)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            category, title_zh, title_en, desc_zh, desc_en,
            content_zh, content_en,
            JSON.stringify(tags_zh || []),
            JSON.stringify(tags_en || [])
        );
        res.json({ id: result.lastInsertRowid, success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/diseases/items/:id', (req, res) => {
    try {
        const { id } = req.params;
        const { category, title_zh, title_en, desc_zh, desc_en, content_zh, content_en, tags_zh, tags_en } = req.body;
        db.prepare(`
            UPDATE disease_items SET 
                category=?, title_zh=?, title_en=?, desc_zh=?, desc_en=?,
                content_zh=?, content_en=?, tags_zh=?, tags_en=?,
                updated_at=strftime('%s', 'now')
            WHERE id=?
        `).run(
            category, title_zh, title_en, desc_zh, desc_en,
            content_zh, content_en,
            JSON.stringify(tags_zh || []),
            JSON.stringify(tags_en || []),
            id
        );
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/diseases/items/:id', (req, res) => {
    try {
        db.prepare('DELETE FROM disease_items WHERE id=?').run(req.params.id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============ 新闻 API ============
app.get('/api/news/categories', (req, res) => {
    try {
        const cats = db.prepare('SELECT * FROM news_categories ORDER BY sort_order').all();
        res.json(cats);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/news/categories', (req, res) => {
    try {
        const { id, name_zh, name_en, sort_order } = req.body;
        db.prepare(`
            INSERT OR REPLACE INTO news_categories (id, name_zh, name_en, sort_order)
            VALUES (?, ?, ?, ?)
        `).run(id, name_zh, name_en, sort_order || 0);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/news/categories/:id', (req, res) => {
    try {
        db.prepare('DELETE FROM news_categories WHERE id=?').run(req.params.id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/news/items', (req, res) => {
    try {
        const items = db.prepare('SELECT * FROM news_items ORDER BY date DESC, created_at DESC').all();
        res.json(items);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/news/items', (req, res) => {
    try {
        const { category, title_zh, title_en, excerpt_zh, excerpt_en, content_zh, content_en, image, link, date } = req.body;
        const result = db.prepare(`
            INSERT INTO news_items 
            (category, title_zh, title_en, excerpt_zh, excerpt_en, content_zh, content_en, image, link, date)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(category, title_zh, title_en, excerpt_zh, excerpt_en, content_zh, content_en, image, link, date);
        res.json({ id: result.lastInsertRowid, success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/news/items/:id', (req, res) => {
    try {
        const { id } = req.params;
        const { category, title_zh, title_en, excerpt_zh, excerpt_en, content_zh, content_en, image, link, date } = req.body;
        db.prepare(`
            UPDATE news_items SET 
                category=?, title_zh=?, title_en=?, excerpt_zh=?, excerpt_en=?,
                content_zh=?, content_en=?, image=?, link=?, date=?,
                updated_at=strftime('%s', 'now')
            WHERE id=?
        `).run(category, title_zh, title_en, excerpt_zh, excerpt_en, content_zh, content_en, image, link, date, id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/news/items/:id', (req, res) => {
    try {
        db.prepare('DELETE FROM news_items WHERE id=?').run(req.params.id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============ 组织 API ============
app.get('/api/orgs', (req, res) => {
    try {
        const items = db.prepare('SELECT * FROM org_items ORDER BY created_at DESC').all();
        res.json(items);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/orgs', (req, res) => {
    try {
        const { name, country, region, desc_zh, desc_en, email, website, logo } = req.body;
        const result = db.prepare(`
            INSERT INTO org_items (name, country, region, desc_zh, desc_en, email, website, logo)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(name, country, region, desc_zh, desc_en, email, website, logo);
        res.json({ id: result.lastInsertRowid, success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/orgs/:id', (req, res) => {
    try {
        const { id } = req.params;
        const { name, country, region, desc_zh, desc_en, email, website, logo } = req.body;
        db.prepare(`
            UPDATE org_items SET 
                name=?, country=?, region=?, desc_zh=?, desc_en=?,
                email=?, website=?, logo=?,
                updated_at=strftime('%s', 'now')
            WHERE id=?
        `).run(name, country, region, desc_zh, desc_en, email, website, logo, id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/orgs/:id', (req, res) => {
    try {
        db.prepare('DELETE FROM org_items WHERE id=?').run(req.params.id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============ 留言 API ============
app.get('/api/contacts', (req, res) => {
    try {
        const items = db.prepare('SELECT * FROM contacts ORDER BY timestamp DESC').all();
        res.json(items);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/contacts', (req, res) => {
    try {
        const { name, email, phone, type, message } = req.body;
        const timestamp = Date.now();
        const date = new Date().toISOString().split('T')[0];
        db.prepare(`
            INSERT INTO contacts (name, email, phone, type, message, date, timestamp, is_read)
            VALUES (?, ?, ?, ?, ?, ?, ?, 0)
        `).run(name, email, phone, type, message, date, timestamp);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/contacts/unread-count', (req, res) => {
    try {
        const result = db.prepare('SELECT COUNT(*) as count FROM contacts WHERE is_read=0').get();
        res.json({ count: result.count });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/contacts/:timestamp/read', (req, res) => {
    try {
        db.prepare('UPDATE contacts SET is_read=1 WHERE timestamp=?').run(req.params.timestamp);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/contacts/read-all', (req, res) => {
    try {
        db.prepare('UPDATE contacts SET is_read=1').run();
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/contacts/read-all', (req, res) => {
    try {
        db.prepare('UPDATE contacts SET is_read=1').run();
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/contacts/read-all', (req, res) => {
    try {
        db.prepare('UPDATE contacts SET is_read=1').run();
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/contacts/:timestamp', (req, res) => {
    try {
        db.prepare('DELETE FROM contacts WHERE timestamp=?').run(req.params.timestamp);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============ 访问统计 API ============

// 获取客户端真实IP
function getClientIP(req) {
    const forwarded = req.headers['x-forwarded-for'];
    const realIp = req.headers['x-real-ip'];
    if (forwarded) {
        return forwarded.split(',')[0].trim();
    }
    if (realIp) {
        return realIp;
    }
    return req.connection?.remoteAddress || req.socket?.remoteAddress || 'unknown';
}

app.get('/api/stats', (req, res) => {
    try {
        const stats = db.prepare('SELECT * FROM visit_stats ORDER BY count DESC').all();
        const totalRow = db.prepare("SELECT value FROM settings WHERE key='total_visits'").get();
        const total = totalRow ? parseInt(totalRow.value) || 0 : 0;
        
        res.json({
            sections: stats,
            total: total,
            pageNames: {
                home: '首页',
                about: '关于我们',
                diseases: '疾病科普',
                news: '最新资讯',
                organizations: '全球组织',
                contact: '联系我们'
            }
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/stats/visitors', (req, res) => {
    try {
        // 获取详细访问记录
        const visitors = db.prepare(`
            SELECT * FROM visit_stats 
            ORDER BY last_visit DESC
            LIMIT 100
        `).all();
        
        res.json({
            visitors: visitors.map(v => ({
                sectionId: v.section_id,
                sectionName: {
                    home: '首页',
                    about: '关于我们',
                    diseases: '疾病科普',
                    news: '最新资讯',
                    organizations: '全球组织',
                    contact: '联系我们'
                }[v.section_id] || v.section_id,
                count: v.count,
                lastVisit: v.last_visit,
                visitors: v.visitors ? JSON.parse(v.visitors) : []
            })),
            total: visitors.reduce((sum, v) => sum + v.count, 0)
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/stats', (req, res) => {
    try {
        const { sectionId, count = 1 } = req.body;
        const now = Date.now();
        const clientIP = getClientIP(req);
        const userAgent = req.headers['user-agent'] || 'unknown';
        const referer = req.headers['referer'] || req.headers['referrer'] || 'direct';
        
        const existing = db.prepare('SELECT * FROM visit_stats WHERE section_id=?').get(sectionId);
        if (existing) {
            // 更新现有统计
            const visitors = JSON.parse(existing.visitors || '[]');
            visitors.unshift({
                ip: clientIP,
                time: now,
                userAgent: userAgent,
                referer: referer
            });
            // 只保留最近100条记录
            const trimmedVisitors = visitors.slice(0, 100);
            
            db.prepare(`
                UPDATE visit_stats SET 
                    count = count + ?,
                    last_visit = ?,
                    total = total + ?,
                    visitors = ?
                WHERE section_id=?
            `).run(count, now, count, JSON.stringify(trimmedVisitors), sectionId);
        } else {
            // 新增统计
            const newVisitors = JSON.stringify([{
                ip: clientIP,
                time: now,
                userAgent: userAgent,
                referer: referer
            }]);
            db.prepare(`
                INSERT INTO visit_stats (section_id, count, visitors, last_visit, total)
                VALUES (?, ?, ?, ?, ?)
            `).run(sectionId, count, newVisitors, now, count);
        }
        
        // 更新总访问量
        const totalRow = db.prepare("SELECT value FROM settings WHERE key='total_visits'").get();
        if (totalRow) {
            const currentTotal = parseInt(totalRow.value) || 0;
            db.prepare("UPDATE settings SET value=? WHERE key='total_visits'").run((currentTotal + count).toString());
        } else {
            db.prepare("INSERT INTO settings (key, value) VALUES ('total_visits', ?)").run(count.toString());
        }
        
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/stats', (req, res) => {
    try {
        db.prepare('DELETE FROM visit_stats').run();
        db.prepare("DELETE FROM settings WHERE key='total_visits'").run();
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/stats/:section/:time', (req, res) => {
    try {
        const { section, time } = req.params;
        const visitTime = parseInt(time);
        
        // 获取当前的 visitors JSON
        const row = db.prepare('SELECT visitors FROM visit_stats WHERE section_id=?').get(section);
        if (!row || !row.visitors) {
            return res.json({ success: true });
        }
        
        // 解析 visitors JSON
        var visitors = JSON.parse(row.visitors);
        // 过滤掉指定时间的记录
        visitors = visitors.filter(function(v) { return v.time !== visitTime; });
        
        // 更新数据库
        const newCount = visitors.length;
        const newLastVisit = visitors.length > 0 ? Math.max.apply(null, visitors.map(function(v) { return v.time; })) : null;
        
        db.prepare('UPDATE visit_stats SET visitors=?, count=?, last_visit=? WHERE section_id=?').run(
            JSON.stringify(visitors), newCount, newLastVisit, section
        );
        
        // 重新计算总数
        const total = db.prepare('SELECT SUM(count) as total FROM visit_stats').get();
        if (total && total.total !== null) {
            db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('total_visits', ?)").run(total.total.toString());
        }
        
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============ 设置 API ============
app.get('/api/settings/:key', (req, res) => {
    try {
        const setting = db.prepare('SELECT value FROM settings WHERE key=?').get(req.params.key);
        res.json(setting ? JSON.parse(setting.value) : null);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/settings', (req, res) => {
    try {
        const { key, value } = req.body;
        const existing = db.prepare('SELECT * FROM settings WHERE key=?').get(key);
        if (existing) {
            db.prepare('UPDATE settings SET value=?, updated_at=strftime(\'%s\', \'now\') WHERE key=?').run(JSON.stringify(value), key);
        } else {
            db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run(key, JSON.stringify(value));
        }
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============ 管理员认证 API ============
app.post('/api/admin/login', (req, res) => {
    try {
        const { username, password } = req.body;
        const passwordHash = Buffer.from(password).toString('base64');
        const user = db.prepare('SELECT * FROM admin_users WHERE username=? AND password=?').get(username, passwordHash);
        
        if (user) {
            // 简单的token，实际使用建议用JWT
            const token = Buffer.from(`${username}:${Date.now()}`).toString('base64');
            res.json({ success: true, token, username: user.username });
        } else {
            res.status(401).json({ error: 'Invalid credentials' });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/admin/change-password', (req, res) => {
    try {
        const { oldPassword, newPassword } = req.body;
        const apiKey = req.headers['x-api-key'] || req.headers['authorization']?.replace('Bearer ', '');
        const validKey = process.env.API_KEY || 'your-secret-api-key';
        
        if (apiKey !== validKey) {
            res.status(403).json({ error: 'Forbidden' });
            return;
        }
        
        const oldHash = Buffer.from(oldPassword).toString('base64');
        const admin = db.prepare('SELECT * FROM admin_users WHERE username=? AND password=?').get('admin', oldHash);
        
        if (!admin) {
            res.status(401).json({ error: 'Current password incorrect' });
            return;
        }
        
        const newHash = Buffer.from(newPassword).toString('base64');
        db.prepare('UPDATE admin_users SET password=? WHERE username=?').run(newHash, 'admin');
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ============ 错误处理 ============
app.use((err, req, res, next) => {
    console.error('Server Error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
});

// ============ 启动服务 ============
const HOST = process.env.HOST || '0.0.0.0';  // 0.0.0.0 允许局域网访问
app.listen(PORT, HOST, () => {
    console.log(`
╔═══════════════════════════════════════════════════════╗
║     线粒体家庭联盟 API 服务                           ║
╠═══════════════════════════════════════════════════════╣
║  状态:     运行中                                     ║
║  端口:     ${PORT}                                       ║
║  地址:     http://${HOST}:${PORT}                        ║
║  数据库:   ${dbPath}     ║
╠═══════════════════════════════════════════════════════╣
║  默认管理员: admin / admin123                          ║
║  请修改 API_KEY 环境变量以确保安全                     ║
╚═══════════════════════════════════════════════════════╝
    `);
});
