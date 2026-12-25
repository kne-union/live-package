// microbundle 不会清空 dist，构建前清理以避免旧动态 chunk 残留被打进发布包
const fs = require('fs');
const path = require('path');

fs.rmSync(path.join(__dirname, '..', 'dist'), { recursive: true, force: true });
