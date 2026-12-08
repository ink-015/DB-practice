# database —— 数据库脚本

本目录存放数据库设计与实现成果（成员B负责）。

## 目录约定

```
database/
├── 01_schema.sql       建库、建表、约束、索引
├── 02_seed_data.sql    基础数据与测试数据
├── 03_backup.sql       完整备份脚本
└── README.md           本说明（可替换为成员B的正式说明）
```

## 脚本要求

- **可重复执行**：`01_schema.sql` 开头需包含 `IF DB_ID('...') IS NOT NULL DROP DATABASE ...` 或 `DROP TABLE IF EXISTS`，保证从零重建不报错。
- **执行顺序**：`01` → `02` → `03`，按文件名前缀顺序执行。
- **字符集**：中文数据统一使用 `NVARCHAR`，避免乱码。
- **外键顺序**：建表时先建被引用表（学院 → 专业 → 班级 → 学生 / 教师 → 课程 → 选课 → 成绩），或建表后统一 `ALTER TABLE ADD CONSTRAINT`。

## 与前端的关系

前端的接口返回字段需与表结构对应，字段命名对照见
[`../frontend/docs/API接口约定.md`](../frontend/docs/API接口约定.md) 的「字段命名对照」小节。

核心对应关系：

| 前端字段 | 数据库表.列 |
|---|---|
| `student_no` | `students.student_no` |
| `class_name` | `classes.class_name` |
| `college_name` | `colleges.college_name` |
| `course_name` | `courses.course_name` |
| `semester_name` | `semesters.semester_name` |
| `regular_score` / `exam_score` / `total_score` | `grades` 表对应列 |
| `enrollment_count` / `enroll_count` | 由选课表聚合统计，非物理列 |
