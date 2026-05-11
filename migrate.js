#!/usr/bin/env node

/**
 * 数据迁移脚本
 * 将 localStorage 中的数据迁移到 SQLite 数据库
 *
 * 使用方法：
 * 1. 在浏览器控制台执行以下代码获取数据：
 *    console.log(JSON.stringify({
 *       aboutSections: JSON.parse(localStorage.getItem('aboutSections') || '[]'),
 *       diseaseCategories: JSON.parse(localStorage.getItem('diseaseCategories') || '[]'),
 *       diseaseItems: JSON.parse(localStorage.getItem('diseaseItems') || '[]'),
 *       newsCategories: JSON.parse(localStorage.getItem('newsCategories') || '[]'),
 *       newsItems: JSON.parse(localStorage.getItem('newsItems') || '[]'),
 *       orgItems: JSON.parse(localStorage.getItem('orgItems') || '[]'),
 *       contacts: JSON.parse(localStorage.getItem('contacts') || '[]'),
 *       visitStats: JSON.parse(localStorage.getItem('visitStats') || '{}')
 *    }, null, 2))
 *
 * 2. 将输出保存为 data.json
 * 3. 上传到服务器后运行：node migrate.js data.json
 */

const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'data.db');

function migrate(data) {
    const db = new Database(dbPath);

    // 初始化表
    db.exec(`
        CREATE TABLE IF NOT EXISTS about_sections (
            id TEXT PRIMARY KEY,
            name_zh TEXT,
            name_en TEXT,
            blocks TEXT
        );

        CREATE TABLE IF NOT EXISTS disease_categories (
            id TEXT PRIMARY KEY,
            name_zh TEXT,
            name_en TEXT
        );

        CREATE TABLE IF NOT EXISTS disease_items (
            id INTEGER PRIMARY KEY,
            category TEXT,
            title_zh TEXT,
            title_en TEXT,
            desc_zh TEXT,
            desc_en TEXT,
            content_zh TEXT,
            content_en TEXT,
            tags_zh TEXT,
            tags_en TEXT
        );

        CREATE TABLE IF NOT EXISTS news_categories (
            id TEXT PRIMARY KEY,
            name_zh TEXT,
            name_en TEXT
        );

        CREATE TABLE IF NOT EXISTS news_items (
            id INTEGER PRIMARY KEY,
            category TEXT,
            title_zh TEXT,
            title_en TEXT,
            excerpt_zh TEXT,
            excerpt_en TEXT,
            content_zh TEXT,
            content_en TEXT,
            image TEXT,
            link TEXT,
            date TEXT
        );

        CREATE TABLE IF NOT EXISTS org_items (
            id INTEGER PRIMARY KEY,
            name TEXT,
            country TEXT,
            region TEXT,
            desc_zh TEXT,
            desc_en TEXT,
            email TEXT,
            website TEXT,
            logo TEXT
        );

        CREATE TABLE IF NOT EXISTS contacts (
            id INTEGER PRIMARY KEY,
            name TEXT,
            email TEXT,
            phone TEXT,
            type TEXT,
            message TEXT,
            date TEXT,
            timestamp INTEGER,
            is_read INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT
        );

        CREATE TABLE IF NOT EXISTS visit_stats (
            section_id TEXT PRIMARY KEY,
            count INTEGER DEFAULT 0,
            visitors TEXT,
            last_visit INTEGER
        );
    `);

    let count = 0;

    // 迁移关于我们
    if (data.aboutSections) {
        const stmt = db.prepare('INSERT OR REPLACE INTO about_sections VALUES (?, ?, ?, ?)');
        data.aboutSections.forEach(s => {
            stmt.run(s.id, s.name_zh, s.name_en, JSON.stringify(s.blocks));
            count++;
        });
        console.log(`✓ 迁移 ${data.aboutSections.length} 条关于我们`);
    }

    // 迁移疾病分类
    if (data.diseaseCategories) {
        const stmt = db.prepare('INSERT OR REPLACE INTO disease_categories VALUES (?, ?, ?)');
        data.diseaseCategories.forEach(c => {
            stmt.run(c.id, c.name_zh, c.name_en);
            count++;
        });
        console.log(`✓ 迁移 ${data.diseaseCategories.length} 条疾病分类`);
    }

    // 迁移疾病项目
    if (data.diseaseItems) {
        const stmt = db.prepare(`
            INSERT OR REPLACE INTO disease_items
            (id, category, title_zh, title_en, desc_zh, desc_en, content_zh, content_en, tags_zh, tags_en)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        data.diseaseItems.forEach(i => {
            stmt.run(
                i.id, i.category, i.title_zh, i.title_en,
                i.desc_zh, i.desc_en, i.content_zh, i.content_en,
                JSON.stringify(i.tags_zh || []), JSON.stringify(i.tags_en || [])
            );
            count++;
        });
        console.log(`✓ 迁移 ${data.diseaseItems.length} 条疾病条目`);
    }

    // 迁移新闻分类
    if (data.newsCategories) {
        const stmt = db.prepare('INSERT OR REPLACE INTO news_categories VALUES (?, ?, ?)');
        data.newsCategories.forEach(c => {
            stmt.run(c.id, c.name_zh, c.name_en);
            count++;
        });
        console.log(`✓ 迁移 ${data.newsCategories.length} 条新闻分类`);
    }

    // 迁移新闻项目
    if (data.newsItems) {
        const stmt = db.prepare(`
            INSERT OR REPLACE INTO news_items
            (id, category, title_zh, title_en, excerpt_zh, excerpt_en, content_zh, content_en, image, link, date)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        data.newsItems.forEach(i => {
            stmt.run(
                i.id, i.category, i.title_zh, i.title_en,
                i.excerpt_zh, i.excerpt_en, i.content_zh, i.content_en,
                i.image, i.link, i.date
            );
            count++;
        });
        console.log(`✓ 迁移 ${data.newsItems.length} 条新闻`);
    }

    // 迁移组织
    if (data.orgItems) {
        const stmt = db.prepare(`
            INSERT OR REPLACE INTO org_items
            (id, name, country, region, desc_zh, desc_en, email, website, logo)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        data.orgItems.forEach(i => {
            stmt.run(
                i.id, i.name, i.country, i.region,
                i.desc_zh, i.desc_en, i.email, i.website, i.logo
            );
            count++;
        });
        console.log(`✓ 迁移 ${data.orgItems.length} 条组织`);
    }

    // 迁移留言
    if (data.contacts) {
        const stmt = db.prepare(`
            INSERT OR REPLACE INTO contacts
            (id, name, email, phone, type, message, date, timestamp, is_read)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
        `);
        data.contacts.forEach(c => {
            stmt.run(c.id || Date.now(), c.name, c.email, c.phone, c.type, c.message, c.date, c.timestamp);
            count++;
        });
        console.log(`✓ 迁移 ${data.contacts.length} 条留言`);
    }

    // 迁移访问统计
    if (data.visitStats && data.visitStats.sections) {
        const stmt = db.prepare(`
            INSERT OR REPLACE INTO visit_stats (section_id, count, visitors, last_visit)
            VALUES (?, ?, ?, ?)
        `);
        Object.entries(data.visitStats.sections).forEach(([sectionId, stats]) => {
            stmt.run(sectionId, stats.count || 0, JSON.stringify(stats.visitors || []), stats.lastVisit);
            count++;
        });
        console.log(`✓ 迁移 ${Object.keys(data.visitStats.sections).length} 个板块访问统计`);
    }

    db.close();
    console.log(`\n✅ 迁移完成！共处理 ${count} 条数据`);
    console.log(`📁 数据库文件: ${dbPath}`);
}

// 运行迁移
const dataFile = process.argv[2];
if (!dataFile) {
    console.error('❌ 请提供数据文件路径');
    console.log('用法: node migrate.js <数据文件.json>');
    process.exit(1);
}

try {
    const data = JSON.parse(fs.readFileSync(dataFile, 'utf-8'));
    migrate(data);
} catch (err) {
    console.error('❌ 读取文件失败:', err.message);
    process.exit(1);
}
