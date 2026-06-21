# 校内设备预约与审批系统

基于 Express + SQLite3 的校内设备预约与审批管理系统，提供完整的 RESTful API 和 Web 管理界面。

## 功能特性

### 后端 API
- 设备管理：设备列表、分类筛选、可用时间段查询
- 预约管理：预约创建、列表查询、详情查看、删除
- 审批流程：待审批、已批准、已驳回、已归还状态流转
- 冲突检测：创建预约和审批时自动检测时间冲突
- 日历视图：未来7天预约占用情况

### 前端界面
- **首页**：用户选择、系统说明、快捷操作入口
- **设备列表**：分类筛选、关键词搜索、快速预约
- **预约日历**：未来7天日历视图、按设备筛选、详情查看
- **预约申请**：可视化可用时间段、冲突实时检测、日历占用预览
- **我的预约**：个人预约记录、状态筛选、详情查看、删除
- **审批管理**：状态统计、多条件筛选、通过/驳回/标记归还操作

## 技术栈

- **后端**：Node.js + Express + SQLite3
- **前端**：原生 HTML + CSS + JavaScript（无框架依赖）
- **样式**：CSS Grid/Flexbox 响应式布局
- **数据存储**：SQLite3 嵌入式数据库

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 初始化数据库（首次运行或重置数据）

```bash
npm run init-db
```

该命令会：
- 删除旧的数据库文件（如果存在）
- 创建 users、equipment、bookings 三张表
- 插入示例数据：6 个用户、7 台设备、7 条预约记录

### 3. 启动服务

```bash
npm start
```

服务启动后：
- 前端页面地址：http://localhost:3000
- API 基础路径：http://localhost:3000/api

## 验证方式

### 1. 接口自动化测试

确保服务已启动后运行：

```bash
npm test
```

测试脚本 `test-api.js` 包含 **36 个测试用例**，覆盖：
- 设备管理：列表、分类筛选、分类列表、可用时间段
- 用户管理：用户列表获取
- 预约管理：创建、查询、筛选、详情、删除
- 冲突检测：完全包含、左边界、右边界、提交时、审批时
- 审批流程：通过、驳回、标记归还
- 边界测试：不存在的资源、状态流转错误、非法操作
- 多条件组合筛选

### 2. 前端手动验证说明

#### 测试账号

| 用户名 | 姓名 | 角色 | 权限 |
|--------|------|------|------|
| admin | 系统管理员 | 管理员 | 审批预约、标记归还 |
| zhangsan | 张三 | 普通用户 | 预约设备 |
| lisi | 李四 | 普通用户 | 预约设备 |
| wangwu | 王五 | 普通用户 | 预约设备 |
| zhaoliu | 赵六 | 普通用户 | 预约设备 |
| qianqi | 钱七 | 普通用户 | 预约设备 |

#### 验证步骤

##### 【验证1：冲突拦截】

1. 访问 http://localhost:3000
2. 选择任意普通用户（如张三）
3. 点击「我要预约」进入预约申请页
4. 选择一个设备和日期，记录一个显示为「已占用」的时间段
5. 在下方时间选择器中手动输入该占用时间段
6. 点击「检查可用性」- 应显示冲突提示
7. 点击「提交预约申请」- 应显示冲突拦截，无法提交
8. 选择一个绿色的可用时间段，再次提交 - 应提交成功

##### 【验证2：审批流程】

1. 回到首页，切换用户为「系统管理员」
2. 点击「审批管理」进入审批看板
3. 查看顶部统计卡片（待审批、已批准、已驳回、已归还数量）
4. 在状态筛选中选择「待审批」
5. 点击某条记录的「通过」按钮，填写审批意见后确认 - 状态变为「已批准」
6. 点击另一条记录的「驳回」按钮，必须填写驳回原因 - 状态变为「已驳回」
7. 在状态筛选中选择「已批准」
8. 点击某条记录的「标记归还」按钮 - 状态变为「已归还」

##### 【验证3：筛选功能】

1. 在审批管理页面：
   - 状态筛选：分别选择待审批/已批准/已驳回/已归还，验证列表正确过滤
   - 申请人搜索：输入「张」，验证只显示姓名含「张」的记录
   - 设备筛选：选择某台设备，验证只显示该设备的预约
2. 在设备列表页面：
   - 分类筛选：选择「投影仪」，验证只显示投影仪设备
   - 关键词搜索：输入「佳能」，验证只显示匹配的设备
3. 在预约日历页面：
   - 设备筛选：选择某台设备，验证日历只显示该设备的预约

##### 【验证4：日历展示】

1. 访问「预约日历」页面
2. 验证显示未来7天的日历视图，当天有高亮边框
3. 点击某个预约卡片，弹出详情模态框
4. 切换设备筛选，验证日历内容实时更新
5. 访问「预约申请」页面，选择某台设备
6. 验证下方显示该设备未来7天的占用预览日历
7. 提交一个新预约后，验证预览日历实时更新

## 数据库说明

### 数据库文件位置

```
./equipment.db
```

### 数据库结构

#### users 表
| 字段 | 类型 | 说明 |
|------|------|------|
| id | INTEGER | 主键，自增 |
| username | TEXT | 用户名，唯一 |
| name | TEXT | 姓名 |
| role | TEXT | 角色：admin/user |
| created_at | DATETIME | 创建时间 |

#### equipment 表
| 字段 | 类型 | 说明 |
|------|------|------|
| id | INTEGER | 主键，自增 |
| name | TEXT | 设备名称 |
| category | TEXT | 设备分类 |
| description | TEXT | 设备描述 |
| location | TEXT | 存放位置 |
| status | TEXT | 设备状态 |
| created_at | DATETIME | 创建时间 |

#### bookings 表
| 字段 | 类型 | 说明 |
|------|------|------|
| id | INTEGER | 主键，自增 |
| equipment_id | INTEGER | 外键，关联 equipment.id |
| user_id | INTEGER | 外键，关联 users.id |
| applicant_name | TEXT | 申请人姓名 |
| start_time | DATETIME | 预约开始时间 |
| end_time | DATETIME | 预约结束时间 |
| purpose | TEXT | 使用用途 |
| status | TEXT | 状态：pending/approved/rejected/returned |
| review_note | TEXT | 审批意见 |
| reviewed_by | INTEGER | 审批人ID |
| reviewed_at | DATETIME | 审批时间 |
| returned_at | DATETIME | 归还时间 |
| created_at | DATETIME | 创建时间 |

### 预约状态流转

```
pending (待审批)
    ├─→ approve → approved (已批准) → return → returned (已归还)
    └─→ reject  → rejected (已驳回)
```

## API 接口文档

### 用户接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/users | 获取用户列表 |

### 设备接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/equipment | 获取设备列表，支持 ?category= 筛选 |
| GET | /api/equipment/categories | 获取设备分类列表 |
| GET | /api/equipment/:id/availability | 获取设备指定日期可用时间段，支持 ?date= |

### 预约接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/bookings | 获取预约列表，支持多参数筛选 |
| GET | /api/bookings/calendar | 获取未来7天预约日历 |
| GET | /api/bookings/:id | 获取单条预约详情 |
| POST | /api/bookings | 创建预约申请 |
| POST | /api/bookings/:id/approve | 批准预约 |
| POST | /api/bookings/:id/reject | 驳回预约 |
| POST | /api/bookings/:id/return | 标记归还 |
| DELETE | /api/bookings/:id | 删除预约（仅待审批或已驳回） |

#### 预约列表筛选参数

- `equipment_id`：按设备ID筛选
- `user_id`：按用户ID筛选
- `applicant_name`：按申请人姓名模糊搜索
- `status`：按状态筛选，支持多状态用逗号分隔（如 `status=approved,returned`）

## 前端文件结构

```
public/
├── index.html              # 首页（用户选择、系统说明）
├── equipment.html          # 设备列表页
├── calendar.html           # 预约日历页
├── booking.html            # 预约申请页
├── my-bookings.html        # 我的预约页
├── admin.html              # 审批管理页
├── css/
│   └── style.css           # 通用样式
└── js/
    ├── common.js           # 通用工具函数
    ├── index.js            # 首页逻辑
    ├── equipment.js        # 设备列表逻辑
    ├── calendar.js         # 预约日历逻辑
    ├── booking.js          # 预约申请逻辑
    ├── my-bookings.js      # 我的预约逻辑
    └── admin.js            # 审批管理逻辑
```

## 已知限制

1. **认证机制**：当前使用 localStorage 模拟用户登录，无真实身份认证。生产环境需接入真实的用户认证系统（如 JWT、Session 等）。

2. **并发控制**：未实现数据库事务和乐观锁，高并发场景下可能出现超卖。生产环境建议使用 PostgreSQL 或 MySQL，并添加事务和行级锁。

3. **通知功能**：当前无邮件/短信通知功能，用户需要主动查看审批状态。可扩展接入邮件服务（如 Nodemailer）。

4. **数据备份**：SQLite3 为文件型数据库，无自动备份机制。建议定期备份 `equipment.db` 文件。

5. **文件上传**：当前不支持上传图片或附件。如需要可扩展 Multer 中间件支持文件上传。

6. **时间粒度**：可用时间段固定为 2 小时一个时段（8:00-20:00）。如需自定义时段可修改后端 `availability` 接口。

7. **移动端适配**：基础响应式布局已支持移动端，但未做专门的移动端交互优化。

## 项目文件说明

| 文件 | 说明 |
|------|------|
| server.js | Express 后端服务主文件 |
| init-db.js | 数据库初始化脚本 |
| test-api.js | 接口自动化测试脚本 |
| package.json | 项目依赖和脚本配置 |
| .gitignore | Git 忽略文件配置 |
| equipment.db | SQLite3 数据库文件（运行 init-db 后生成） |

## 提交规范

**不得提交以下文件：**
- `node_modules/` 目录
- `*.db` 数据库文件
- `*.log` 日志文件
- 编辑器配置文件（`.vscode/`, `.idea/` 等）
- 环境变量文件（`.env`）
