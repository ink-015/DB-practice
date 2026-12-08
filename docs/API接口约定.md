# 前端接口约定（供后端成员A对接）

> 版本：V1.1 · 编写：成员C（前端）
> 用途：后端按本文实现路由即可，前端无需再改代码。
> 切换方式：把 `assets/js/config.js` 里的 `USE_MOCK` 改成 `false`。

---

## 〇、小组已确认的技术决定

以下三项已由小组确认，前端已按此实现，后端请同步：

| 事项 | 决定 | 对后端的要求 |
|---|---|---|
| **前后端架构** | **前后端分离** | 后端只提供 JSON 接口，不渲染 HTML 模板；前端为独立静态站点，通过 HTTP 调用接口 |
| **用户权限** | **不区分用户，所有账户功能一致** | 登录后不返回 `role` 字段，任何已登录账号都可访问全部菜单与接口；只需校验「是否已登录」 |
| **首版功能范围** | **包含学院、专业、班级、教师管理** | 需实现 `/colleges` `/majors` `/classes` `/teachers` 四个模块的完整增删改查 |

### 前后端分离的部署方式

前端是纯静态文件（HTML + CSS + 原生 JS，无构建步骤），任选其一即可：

1. **Nginx / Apache 托管**：把 `frontend/` 目录作为静态站点根目录，配置反向代理把 `/api/*` 转发到后端端口。
2. **后端框架托管静态目录**：Flask 用 `Flask(__name__, static_folder='../frontend', static_url_path='')`，Django 用 `TEMPLATES` 之外的静态文件配置。注意此时仍由前端用 `fetch` 调接口，不走模板渲染。
3. **本地演示**：前端 `python -m http.server`，后端另起端口，并把 `config.js` 的 `BASE_URL` 改为 `http://127.0.0.1:5000/api`（后端需开启 CORS）。

跨端口部署时，后端需允许前端来源的 CORS 请求，并放行 `Authorization` 请求头。

---

## 一、通用约定

| 项目 | 约定 |
|---|---|
| 基础路径 | `/api`（可在 `config.js` 的 `BASE_URL` 调整） |
| 请求格式 | `Content-Type: application/json`，请求体为 JSON |
| 响应格式 | `Content-Type: application/json` |
| 认证方式 | 登录后返回 `token`，前端放在请求头 `Authorization: Bearer <token>` |
| 列表分页 | 请求参数 `page`（从 1 开始）、`page_size` |

### 统一响应结构

```json
{ "code": 0, "message": "ok", "data": { } }
```

- `code = 0` 表示成功，前端只取 `data` 使用。
- `code != 0` 表示业务失败，前端展示 `message`。

### 错误响应

| HTTP 状态码 | 场景 | 前端行为 |
|---|---|---|
| 400 | 参数不合法（必填为空、成绩超范围等） | 在表单或弹窗内展示 `message` |
| 401 | 未登录或登录失效 | 清除本地 token，跳转登录页 |
| 409 | 业务约束冲突（编号重复、存在关联数据、重复选课） | 展示 `message`，删除类操作会二次确认 |
| 404 | 资源不存在 | 展示 `message` |
| 500 | 服务器错误 | 展示 `message` |

前端对 `message` 的处理是「原样展示」，因此**后端返回的中文提示需要可直接面向用户**，例如
`"学号 20220101 已存在"`、`"该课程已有选课记录，无法删除"`。

---

## 二、账户

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/auth/login` | 登录 |
| POST | `/auth/register` | 注册 |
| POST | `/auth/logout` | 退出登录 |
| GET | `/auth/me` | 获取当前登录用户 |
| PUT | `/auth/password` | 修改密码（可选，账户页已预留） |

**POST /auth/login**

```json
// 请求
{ "username": "admin", "password": "admin123" }

// 成功 data（不返回 role，系统不区分用户角色）
{
  "token": "xxxxx",
  "user": { "id": 1, "username": "admin", "real_name": "系统管理员" }
}

// 失败（401）
{ "code": 401, "message": "账号或密码错误" }
```

> 密码不能明文保存，后端需做哈希（说明书 2. 账户管理）。

**POST /auth/register**

```json
// 请求
{ "username": "zhangsan", "password": "123456", "real_name": "张三" }

// 成功 data
{ "id": 3, "username": "zhangsan" }
```

校验：账号至少 3 个字符、密码至少 6 个字符、账号唯一。

---

## 三、学生

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/students` | 分页查询 |
| POST | `/students` | 新增 |
| PUT | `/students/{id}` | 修改 |
| DELETE | `/students/{id}` | 删除（可带 `?force=1`） |

**GET /students** 查询参数

| 参数 | 说明 |
|---|---|
| `page` / `page_size` | 分页 |
| `keyword` | 学号或姓名，模糊匹配 |
| `college_id` / `major_id` / `class_id` | 按组织筛选 |
| `gender` | 男 / 女 |

**返回 data（分页结构）**

```json
{
  "items": [
    {
      "id": 1,
      "student_no": "20220101",
      "name": "张三",
      "gender": "男",
      "phone": "13812345678",
      "class_id": 1,
      "class_name": "软件2201班",
      "major_id": 1,
      "major_name": "软件工程",
      "college_id": 1,
      "college_name": "计算机学院",
      "enroll_date": "2022-09-01",
      "status": "在读",
      "enrollment_count": 4
    }
  ],
  "total": 58,
  "page": 1,
  "page_size": 10,
  "total_pages": 6
}
```

> `enrollment_count` 用于在列表显示选课数，删除确认时也会用到。

**POST / PUT 请求体**

```json
{
  "student_no": "20220101",
  "name": "张三",
  "gender": "男",
  "phone": "13812345678",
  "class_id": 1,
  "enroll_date": "2022-09-01",
  "status": "在读"
}
```

校验：学号必填且唯一、姓名必填、班级必填、手机号格式（11 位）。

**DELETE /students/{id}**

- 该学生无选课记录：直接删除，返回 `{ "deleted": 1 }`。
- 该学生有选课/成绩记录：返回 **409**，message 说明关联记录条数。
- 前端二次确认后带 `?force=1` 重新请求，后端需连同选课与成绩记录一并删除。

---

## 四、组织（学院 / 专业 / 班级）

| 方法 | 路径 |
|---|---|
| GET / POST | `/colleges` |
| PUT / DELETE | `/colleges/{id}` |
| GET / POST | `/majors` |
| PUT / DELETE | `/majors/{id}` |
| GET / POST | `/classes` |
| PUT / DELETE | `/classes/{id}` |

这三类接口**不分页**，直接返回数组。

**学院**

```json
{ "id": 1, "college_no": "C01", "name": "计算机学院", "major_count": 2 }
```

**专业**（查询参数：`college_id`、`keyword`）

```json
{ "id": 1, "major_no": "M0101", "name": "软件工程", "college_id": 1, "college_name": "计算机学院", "class_count": 2 }
```

**班级**（查询参数：`college_id`、`major_id`、`keyword`）

```json
{
  "id": 1, "class_no": "01012201", "name": "软件2201班",
  "major_id": 1, "major_name": "软件工程",
  "college_id": 1, "college_name": "计算机学院",
  "grade_year": 2022, "student_count": 5
}
```

删除约束（返回 409）：学院下有专业、专业下有班级、班级下有学生时不允许删除。

---

## 五、教师

| 方法 | 路径 |
|---|---|
| GET / POST | `/teachers` |
| PUT / DELETE | `/teachers/{id}` |

查询参数：`keyword`（工号或姓名）、`college_id`。不分页，返回数组。

```json
{
  "id": 1, "teacher_no": "T1001", "name": "周建国", "gender": "男",
  "title": "教授", "phone": "13812345678",
  "college_id": 1, "college_name": "计算机学院", "course_count": 2
}
```

`title` 取值：`教授` / `副教授` / `讲师` / `助教`。删除约束：仍承担课程时返回 409。

---

## 六、课程

| 方法 | 路径 |
|---|---|
| GET / POST | `/courses` |
| PUT / DELETE | `/courses/{id}` |

**GET** 查询参数：`page`、`page_size`、`keyword`（编号或名称）、`teacher_id`。**分页返回。**

```json
{
  "items": [
    {
      "id": 1, "course_no": "CS101", "name": "程序设计基础",
      "credit": 4, "hours": 64,
      "teacher_id": 1, "teacher_name": "周建国",
      "enroll_count": 32
    }
  ],
  "total": 12, "page": 1, "page_size": 10, "total_pages": 2
}
```

校验：课程编号唯一、学分 0~10。删除约束：已有选课记录时返回 409。

---

## 七、学期

| 方法 | 路径 |
|---|---|
| GET / POST | `/semesters` |
| PUT / DELETE | `/semesters/{id}` |

不分页，返回数组。

```json
{
  "id": 3, "semester_no": "2025-2026-1", "name": "2025-2026学年第一学期",
  "start_date": "2025-09-01", "end_date": "2026-01-18",
  "is_current": 1, "enroll_count": 96
}
```

`is_current` 为 1 表示当前学期（同一时间只应有一个）。删除约束：已有选课记录时返回 409。

---

## 八、选课记录

| 方法 | 路径 |
|---|---|
| GET / POST | `/enrollments` |
| DELETE | `/enrollments/{id}` |

**GET** 查询参数：`page`、`page_size`、`keyword`（学号或姓名）、`student_id`、`class_id`、`course_id`、`semester_id`。**分页返回。**

```json
{
  "items": [
    {
      "id": 1,
      "student_id": 1, "student_no": "20220101", "student_name": "张三",
      "class_id": 1, "class_name": "软件2201班",
      "course_id": 3, "course_no": "CS201", "course_name": "数据库系统原理", "credit": 3,
      "semester_id": 3, "semester_name": "2025-2026学年第一学期",
      "created_at": "2025-09-03",
      "regular_score": 88, "exam_score": 92, "total_score": 90,
      "has_grade": true
    }
  ],
  "total": 212, "page": 1, "page_size": 10, "total_pages": 22
}
```

**POST 请求体**

```json
{ "student_id": 1, "course_id": 3, "semester_id": 3 }
```

**业务规则（说明书 4.2）**：同一学生在同一学期不能重复选择同一门课程，重复时返回 **409**。

**DELETE**：该选课记录已录入成绩时返回 409，需先删除成绩。

---

## 九、成绩

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/grades` | 成绩查询（按选课记录列出，分页） |
| PUT | `/grades/{enrollment_id}` | 录入或修改成绩 |

**GET** 查询参数：

| 参数 | 说明 |
|---|---|
| `page` / `page_size` | 分页 |
| `keyword` | 学号或姓名 |
| `student_id` / `class_id` / `course_id` / `semester_id` | 维度筛选 |
| `only_graded` | `1` 只看已录入，`0` 只看未录入，空则全部 |
| `min_score` / `max_score` | 总评分数区间 |

返回结构与 `/enrollments` 相同。

**PUT /grades/{enrollment_id}**

```json
// 请求
{ "regular_score": 88, "exam_score": 92, "total_score": 90 }

// 成功 data：返回更新后的选课记录（含成绩字段）
```

校验规则（说明书 4.2）：
- 平时分、考试分必填，范围 0~100，超出返回 400。
- `total_score` 可不传，后端按 **平时分 × 40% + 考试分 × 60%** 计算并四舍五入取整；前端默认按此规则自动填充。
- 同一选课记录只保留一条成绩记录（存在则更新，不存在则新增）。

---

## 十、统计

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/stats/overview` | 首页概览 |
| GET | `/stats/student-count` | 学生人数分布 |
| GET | `/stats/grade-distribution` | 成绩分段分布 |
| GET | `/stats/course-average` | 课程平均分比较 |
| GET | `/stats/grade-ranking` | 成绩排名 |

**GET /stats/overview**

```json
{
  "student_count": 58, "class_count": 12, "course_count": 12,
  "teacher_count": 8, "enrollment_count": 212,
  "avg_score": 78.4, "pass_rate": 88.2,
  "current_semester": "2025-2026学年第一学期"
}
```

**GET /stats/student-count?by=college|major|class**

```json
[ { "label": "计算机学院", "value": 21 }, { "label": "电子信息学院", "value": 19 } ]
```

**GET /stats/grade-distribution**（筛选参数：`semester_id`、`course_id`、`class_id`）

```json
{
  "total": 212,
  "bands": [
    { "label": "90~100 优秀", "value": 38 },
    { "label": "80~89 良好", "value": 62 },
    { "label": "70~79 中等", "value": 51 },
    { "label": "60~69 及格", "value": 36 },
    { "label": "0~59 不及格", "value": 25 }
  ]
}
```

**GET /stats/course-average**（筛选参数同上）

```json
[
  {
    "course_id": 3, "label": "数据库系统原理",
    "avg": 81.5, "count": 24, "pass_rate": 91.7,
    "max": 97, "min": 52
  }
]
```

按 `avg` 降序排列。

**GET /stats/grade-ranking?limit=20**（筛选参数同上）

```json
{
  "total": 58,
  "items": [
    {
      "rank": 1, "student_id": 1, "student_no": "20220101", "student_name": "张三",
      "class_name": "软件2201班",
      "course_count": 4, "total_score": 348, "avg_score": 87.0, "gpa": 3.7
    }
  ]
}
```

- `avg_score` = 该生所选课程总评的平均值。
- `gpa` 为 4.0 制换算，前端按下列规则计算，后端若采用不同规则请提前说明：
  90~100 → 4.0；85~89 → 3.7；82~84 → 3.3；78~81 → 3.0；75~77 → 2.7；
  72~74 → 2.3；68~71 → 2.0；64~67 → 1.5；60~63 → 1.0；&lt;60 → 0。

---

## 十一、权限说明

**本系统不区分用户角色**：任何注册并登录成功的账号，都可以访问全部菜单、全部页面、全部接口。

- 后端只需校验请求是否携带有效 token（未登录返回 401），不需要做角色或权限判断。
- 用户表不需要 `role` 字段；接口返回的用户信息也不含 `role`。
- 前端左侧导航对所有登录用户展示相同的完整菜单，不做按角色隐藏。

---

## 十二、前端已实现的业务校验（后端也需保证）

这些规则前端已经做了即时提示，但**后端必须独立校验一遍**，不能只依赖前端：

1. 学号、课程编号、班级编号、专业编号、学院编号、教师编号、学期代码唯一。
2. 成绩范围 0~100；平时分、考试分必填。
3. 同一学生同一学期同一课程不能重复选课。
4. 删除时存在关联数据则拒绝（学生-选课、课程-选课、班级-学生、学期-选课、教师-课程、学院-专业、专业-班级）。
5. 登录失败返回 401，并给出明确提示。

---

## 十三、字段命名对照

前端使用的字段名与说明书数据主题的对应关系，便于数据库负责人核对：

| 说明书数据表 | 前端字段 |
|---|---|
| 用户表 | `username` `password`（仅请求体）`real_name` |
| 学院表 | `college_no` `name` |
| 专业表 | `major_no` `name` `college_id` |
| 班级表 | `class_no` `name` `major_id` `grade_year` |
| 学生表 | `student_no` `name` `gender` `phone` `class_id` `enroll_date` `status` |
| 教师表 | `teacher_no` `name` `gender` `title` `phone` `college_id` |
| 课程表 | `course_no` `name` `credit` `hours` `teacher_id` |
| 学期表 | `semester_no` `name` `start_date` `end_date` `is_current` |
| 选课记录表 | `student_id` `course_id` `semester_id` `created_at` |
| 成绩表 | `enrollment_id` `regular_score` `exam_score` `total_score` |

如需调整字段名，请先在小组群说明，前端会同步修改 `assets/js/api.js` 与各页面。
