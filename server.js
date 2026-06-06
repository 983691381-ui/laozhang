// ============================================
// 🏡 老张房产观 · 购房需求问卷 后端服务器
// 技术栈: Express + JSON 文件存储
// 部署: Render / Railway / 自有服务器
// ============================================

const express = require('express');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

const PORT = process.env.PORT || 3000;
const app = express();
app.use(express.json());

// ===== JSON 文件存储 =====
const DATA_FILE = path.join(__dirname, 'data.json');

function readData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    }
  } catch (e) { console.error('读取数据文件失败:', e.message); }
  return { records: [] };
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// ===== 静态文件 =====
app.use(express.static(path.join(__dirname, 'public')));

// ===== 管理员认证 =====
function adminAuth(req, res, next) {
  const token = req.headers['x-admin-token'];
  if (!token) return res.status(401).json({ error: '未授权' });
  try {
    const decoded = JSON.parse(Buffer.from(token, 'base64').toString());
    if (decoded.expires > Date.now() && bcrypt.compareSync(decoded.password, bcrypt.hashSync('yianjia888', 10))) {
      return next();
    }
  } catch (e) {}
  return res.status(401).json({ error: '登录已过期' });
}

// ===== API 路由 =====

// 管理员登录
app.post('/api/login', (req, res) => {
  const { password } = req.body;
  if (!password) return res.status(400).json({ error: '请输入密码' });
  if (bcrypt.compareSync(password, bcrypt.hashSync('yianjia888', 10))) {
    const token = Buffer.from(JSON.stringify({
      password,
      expires: Date.now() + 7 * 24 * 60 * 60 * 1000
    })).toString('base64');
    return res.json({ success: true, token });
  }
  res.status(401).json({ error: '密码错误' });
});

// 验证 token
app.post('/api/verify', (req, res) => {
  const token = req.headers['x-admin-token'];
  if (!token) return res.json({ valid: false });
  try {
    const decoded = JSON.parse(Buffer.from(token, 'base64').toString());
    if (decoded.expires > Date.now() && bcrypt.compareSync(decoded.password, bcrypt.hashSync('yianjia888', 10))) {
      return res.json({ valid: true });
    }
  } catch (e) {}
  res.json({ valid: false });
});

// 提交问卷
app.post('/api/records', (req, res) => {
  try {
    const data = req.body;
    if (!data.name || !data.phone || !data.area || !data.budget) {
      return res.status(400).json({ error: '请填写必填项' });
    }

    const db = readData();
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const now = new Date().toLocaleString('zh-CN', { hour12: false });

    const record = {
      id,
      name: data.name,
      phone: data.phone,
      gender: data.gender || '',
      age: data.age || '',
      occupation: data.occupation || '',
      family: data.family || '',
      area: data.area,
      subarea: data.subarea || '',
      budget: data.budget,
      layout: data.layout || '',
      size: data.size || '',
      floor: data.floor || '',
      houseType: data.houseType || '',
      decoration: data.decoration || '',
      orientation: data.orientation || '',
      propertyType: data.propertyType || '',
      purpose: data.purpose || '',
      status: data.status || '正在看房',
      timeline: data.timeline || '',
      payment: data.payment || '',
      downPayment: data.downPayment || '',
      concerns: Array.isArray(data.concerns) ? data.concerns : [],
      note: data.note || '',
      source: data.source || '',
      createdAt: now,
      updatedAt: now,
    };

    db.records.unshift(record);
    writeData(db);

    res.json({ success: true, id, message: '提交成功！感谢您的信任 🙏' });
  } catch (err) {
    console.error('提交错误:', err);
    res.status(500).json({ error: '提交失败' });
  }
});

// 获取记录列表
app.get('/api/records', adminAuth, (req, res) => {
  try {
    const db = readData();
    let records = db.records;
    const { search, area } = req.query;

    if (search) {
      const s = search.toLowerCase();
      records = records.filter(r =>
        r.name.toLowerCase().includes(s) ||
        r.phone.includes(s) ||
        r.area.includes(s)
      );
    }
    if (area) {
      records = records.filter(r => r.area === area);
    }

    res.json({ records });
  } catch (err) {
    res.status(500).json({ error: '查询失败' });
  }
});

// 获取单条记录
app.get('/api/records/:id', adminAuth, (req, res) => {
  try {
    const db = readData();
    const record = db.records.find(r => r.id === req.params.id);
    if (!record) return res.status(404).json({ error: '记录不存在' });
    res.json({ record });
  } catch (err) {
    res.status(500).json({ error: '查询失败' });
  }
});

// 更新记录
app.put('/api/records/:id', adminAuth, (req, res) => {
  try {
    const db = readData();
    const idx = db.records.findIndex(r => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: '记录不存在' });

    const now = new Date().toLocaleString('zh-CN', { hour12: false });
    const d = req.body;

    db.records[idx] = {
      ...db.records[idx],
      name: d.name || db.records[idx].name,
      phone: d.phone || db.records[idx].phone,
      gender: d.gender !== undefined ? d.gender : db.records[idx].gender,
      age: d.age !== undefined ? d.age : db.records[idx].age,
      occupation: d.occupation !== undefined ? d.occupation : db.records[idx].occupation,
      family: d.family !== undefined ? d.family : db.records[idx].family,
      area: d.area || db.records[idx].area,
      subarea: d.subarea !== undefined ? d.subarea : db.records[idx].subarea,
      budget: d.budget || db.records[idx].budget,
      layout: d.layout !== undefined ? d.layout : db.records[idx].layout,
      size: d.size !== undefined ? d.size : db.records[idx].size,
      floor: d.floor !== undefined ? d.floor : db.records[idx].floor,
      houseType: d.houseType !== undefined ? d.houseType : db.records[idx].houseType,
      decoration: d.decoration !== undefined ? d.decoration : db.records[idx].decoration,
      orientation: d.orientation !== undefined ? d.orientation : db.records[idx].orientation,
      propertyType: d.propertyType !== undefined ? d.propertyType : db.records[idx].propertyType,
      purpose: d.purpose !== undefined ? d.purpose : db.records[idx].purpose,
      status: d.status || db.records[idx].status,
      timeline: d.timeline !== undefined ? d.timeline : db.records[idx].timeline,
      payment: d.payment !== undefined ? d.payment : db.records[idx].payment,
      downPayment: d.downPayment !== undefined ? d.downPayment : db.records[idx].downPayment,
      concerns: d.concerns !== undefined ? d.concerns : db.records[idx].concerns,
      note: d.note !== undefined ? d.note : db.records[idx].note,
      source: d.source !== undefined ? d.source : db.records[idx].source,
      updatedAt: now,
    };

    writeData(db);
    res.json({ success: true, message: '更新成功' });
  } catch (err) {
    res.status(500).json({ error: '更新失败' });
  }
});

// 删除记录
app.delete('/api/records/:id', adminAuth, (req, res) => {
  try {
    const db = readData();
    const idx = db.records.findIndex(r => r.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: '记录不存在' });
    db.records.splice(idx, 1);
    writeData(db);
    res.json({ success: true, message: '已删除' });
  } catch (err) {
    res.status(500).json({ error: '删除失败' });
  }
});

// 统计
app.get('/api/stats', adminAuth, (req, res) => {
  try {
    const db = readData();
    const records = db.records;
    const total = records.length;
    const ready = records.filter(r => r.status === '准备入手').length;
    const bought = records.filter(r => r.status === '已购买').length;

    // 热门区域
    const areaFreq = {};
    records.forEach(r => { areaFreq[r.area] = (areaFreq[r.area] || 0) + 1; });
    const topArea = Object.entries(areaFreq).sort((a, b) => b[1] - a[1]);
    const topAreaName = topArea.length ? topArea[0][0] : '-';

    res.json({ total, ready, bought, topArea: topAreaName });
  } catch (err) {
    res.status(500).json({ error: '统计失败' });
  }
});

// ===== 前端入口 =====
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ===== 启动 =====
app.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════════════╗');
  console.log('  ║     🏡 老张房产观 · 问卷服务已启动        ║');
  console.log('  ╚══════════════════════════════════════════════╝');
  console.log('');
  console.log('  📍 本地地址:     http://localhost:' + PORT);
  console.log('  🔑 管理密码:     yianjia888');
  console.log('  ────────────────────────────────────────────');
  console.log('  📌 部署到互联网（免费）:');
  console.log('     推荐: Render.com → 连接 GitHub 仓库即可');
  console.log('  ────────────────────────────────────────────');
  console.log('');
});
