/* =========================================================
   mock-server.js - 浏览器内的模拟后端
   ---------------------------------------------------------
   实现与真实后端完全相同的路由和返回结构（含分页、
   唯一性校验、关联删除限制、成绩范围校验）。
   目的是在后端未就绪时，前端就能完整演示与自测。

   数据持久化在 localStorage，刷新页面不会丢失新增/修改。
   ========================================================= */

(function (global) {
  'use strict';

  var STORE_KEY = 'sms_mock_db_v1';

  var db = null;

  function load() {
    var raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      try {
        db = JSON.parse(raw);
        if (db && db.students) return;
      } catch (e) { /* 解析失败则重建 */ }
    }
    db = JSON.parse(JSON.stringify(global.MockSeed));
    save();
  }

  function save() { localStorage.setItem(STORE_KEY, JSON.stringify(db)); }

  function reset() {
    localStorage.removeItem(STORE_KEY);
    db = JSON.parse(JSON.stringify(global.MockSeed));
    save();
  }

  function nextId(list) {
    return list.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1;
  }

  /* ---------- 关联查询辅助 ---------- */

  function classById(id) { return db.classes.filter(function (c) { return c.id === +id; })[0]; }
  function majorById(id) { return db.majors.filter(function (m) { return m.id === +id; })[0]; }
  function collegeById(id) { return db.colleges.filter(function (c) { return c.id === +id; })[0]; }
  function teacherById(id) { return db.teachers.filter(function (t) { return t.id === +id; })[0]; }
  function studentById(id) { return db.students.filter(function (s) { return s.id === +id; })[0]; }
  function courseById(id) { return db.courses.filter(function (c) { return c.id === +id; })[0]; }
  function semesterById(id) { return db.semesters.filter(function (s) { return s.id === +id; })[0]; }
  function gradeByEnrollment(id) {
    return db.grades.filter(function (g) { return g.enrollment_id === +id; })[0] || null;
  }

  function classFullName(id) {
    var c = classById(id);
    if (!c) return '-';
    var m = majorById(c.major_id);
    var col = m ? collegeById(m.college_id) : null;
    return (col ? col.name + ' / ' : '') + (m ? m.name + ' / ' : '') + c.name;
  }

  /* ---------- 分页 ---------- */

  function paginate(list, params) {
    var page = Math.max(1, parseInt(params.page, 10) || 1);
    var size = Math.max(1, parseInt(params.page_size, 10) || 10);
    var total = list.length;
    var start = (page - 1) * size;
    return {
      items: list.slice(start, start + size),
      total: total,
      page: page,
      page_size: size,
      total_pages: Math.max(1, Math.ceil(total / size))
    };
  }

  function fail(message, status) {
    var err = new Error(message);
    err.name = 'ApiError';
    err.status = status || 400;
    return Promise.reject(err);
  }

  function ok(data) {
    return new Promise(function (resolve) { setTimeout(function () { resolve(data); }, 120); });
  }

  function contains(haystack, needle) {
    if (!needle) return true;
    return String(haystack || '').toLowerCase().indexOf(String(needle).toLowerCase()) !== -1;
  }

  /* ---------- 学生 ---------- */

  function enrichStudent(s) {
    var c = classById(s.class_id);
    var m = c ? majorById(c.major_id) : null;
    var col = m ? collegeById(m.college_id) : null;
    return {
      id: s.id,
      student_no: s.student_no,
      name: s.name,
      gender: s.gender,
      phone: s.phone,
      class_id: s.class_id,
      class_name: c ? c.name : '-',
      major_id: m ? m.id : null,
      major_name: m ? m.name : '-',
      college_id: col ? col.id : null,
      college_name: col ? col.name : '-',
      enroll_date: s.enroll_date,
      status: s.status
    };
  }

  function listStudents(params) {
    params = params || {};
    var rows = db.students.map(enrichStudent).filter(function (s) {
      if (params.keyword &&
          !contains(s.student_no, params.keyword) &&
          !contains(s.name, params.keyword)) return false;
      if (params.class_id && +s.class_id !== +params.class_id) return false;
      if (params.college_id && +s.college_id !== +params.college_id) return false;
      if (params.major_id && +s.major_id !== +params.major_id) return false;
      if (params.gender && s.gender !== params.gender) return false;
      return true;
    });
    var paged = paginate(rows, params);
    paged.items = paged.items.map(function (s) {
      s.enrollment_count = db.enrollments.filter(function (e) { return e.student_id === s.id; }).length;
      return s;
    });
    return paged;
  }

  function validateStudent(d, editingId) {
    if (!d.student_no || !String(d.student_no).trim()) return '学号不能为空';
    if (!d.name || !String(d.name).trim()) return '姓名不能为空';
    if (!d.class_id) return '请选择所属班级';
    if (d.phone && !/^1[3-9]\d{9}$/.test(String(d.phone).trim())) return '联系方式格式不正确（应为 11 位手机号）';
    var dup = db.students.filter(function (s) {
      return s.student_no === String(d.student_no).trim() && s.id !== editingId;
    })[0];
    if (dup) return '学号 ' + d.student_no + ' 已存在';
    return null;
  }

  /* ---------- 路由分发 ---------- */

  var routes = {};

  routes['POST /auth/login'] = function (p, body) {
    var u = db.users.filter(function (x) { return x.username === body.username; })[0];
    if (!u || u.password_hash !== body.password) return fail('账号或密码错误', 401);
    return ok({
      token: 'mock-token-' + u.id + '-' + Date.now(),
      user: { id: u.id, username: u.username, real_name: u.real_name }
    });
  };

  routes['POST /auth/register'] = function (p, body) {
    if (!body.username || String(body.username).trim().length < 3) return fail('账号至少 3 个字符');
    if (!body.password || String(body.password).length < 6) return fail('密码至少 6 个字符');
    if (db.users.filter(function (x) { return x.username === body.username; }).length) {
      return fail('账号 ' + body.username + ' 已被注册');
    }
    var u = {
      id: nextId(db.users),
      username: String(body.username).trim(),
      password_hash: body.password,
      real_name: body.real_name || body.username,
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' ')
    };
    db.users.push(u);
    save();
    return ok({ id: u.id, username: u.username });
  };

  routes['POST /auth/logout'] = function () { return ok({}); };

  routes['GET /auth/me'] = function () {
    var token = global.Api.getToken();
    if (!token) return fail('未登录', 401);
    var id = parseInt(String(token).split('-')[2], 10) || 1;
    var u = db.users.filter(function (x) { return x.id === id; })[0] || db.users[0];
    return ok({ id: u.id, username: u.username, real_name: u.real_name });
  };

  /* 学生 CRUD */
  routes['GET /students'] = function (p) { return ok(listStudents(p)); };

  routes['POST /students'] = function (p, body) {
    var err = validateStudent(body, null);
    if (err) return fail(err);
    var s = {
      id: nextId(db.students),
      student_no: String(body.student_no).trim(),
      name: String(body.name).trim(),
      gender: body.gender || '男',
      phone: body.phone || '',
      class_id: +body.class_id,
      enroll_date: body.enroll_date || new Date().toISOString().slice(0, 10),
      status: body.status || '在读'
    };
    db.students.push(s);
    save();
    return ok(enrichStudent(s));
  };

  routes['PUT /students/:id'] = function (p, body) {
    var s = studentById(p.id);
    if (!s) return fail('学生不存在', 404);
    var err = validateStudent(body, s.id);
    if (err) return fail(err);
    s.student_no = String(body.student_no).trim();
    s.name = String(body.name).trim();
    s.gender = body.gender || s.gender;
    s.phone = body.phone || '';
    s.class_id = +body.class_id;
    if (body.enroll_date) s.enroll_date = body.enroll_date;
    if (body.status) s.status = body.status;
    save();
    return ok(enrichStudent(s));
  };

  routes['DELETE /students/:id'] = function (p) {
    var s = studentById(p.id);
    if (!s) return fail('学生不存在', 404);
    var related = db.enrollments.filter(function (e) { return e.student_id === s.id; });
    if (related.length && !p.force) {
      return fail('该学生存在 ' + related.length + ' 条选课/成绩记录，无法直接删除', 409);
    }
    if (related.length && p.force) {
      var eids = related.map(function (e) { return e.id; });
      db.grades = db.grades.filter(function (g) { return eids.indexOf(g.enrollment_id) === -1; });
      db.enrollments = db.enrollments.filter(function (e) { return e.student_id !== s.id; });
    }
    db.students = db.students.filter(function (x) { return x.id !== s.id; });
    save();
    return ok({ deleted: s.id });
  };

  /* 学院 */
  routes['GET /colleges'] = function () {
    return ok(db.colleges.map(function (c) {
      return {
        id: c.id, college_no: c.college_no, name: c.name,
        major_count: db.majors.filter(function (m) { return m.college_id === c.id; }).length
      };
    }));
  };
  routes['POST /colleges'] = function (p, body) {
    if (!body.college_no || !body.name) return fail('学院编号和名称不能为空');
    if (db.colleges.some(function (c) { return c.college_no === body.college_no; })) return fail('学院编号已存在');
    var c = { id: nextId(db.colleges), college_no: body.college_no, name: body.name };
    db.colleges.push(c); save();
    return ok(c);
  };
  routes['PUT /colleges/:id'] = function (p, body) {
    var c = collegeById(p.id);
    if (!c) return fail('学院不存在', 404);
    if (!body.college_no || !body.name) return fail('学院编号和名称不能为空');
    if (db.colleges.some(function (x) { return x.college_no === body.college_no && x.id !== c.id; })) return fail('学院编号已存在');
    c.college_no = body.college_no; c.name = body.name; save();
    return ok(c);
  };
  routes['DELETE /colleges/:id'] = function (p) {
    var c = collegeById(p.id);
    if (!c) return fail('学院不存在', 404);
    if (db.majors.some(function (m) { return m.college_id === c.id; })) return fail('该学院下仍有关联专业，无法删除', 409);
    db.colleges = db.colleges.filter(function (x) { return x.id !== c.id; }); save();
    return ok({ deleted: c.id });
  };

  /* 专业 */
  routes['GET /majors'] = function (p) {
    var rows = db.majors.map(function (m) {
      var col = collegeById(m.college_id);
      return {
        id: m.id, major_no: m.major_no, name: m.name,
        college_id: m.college_id, college_name: col ? col.name : '-',
        class_count: db.classes.filter(function (c) { return c.major_id === m.id; }).length
      };
    }).filter(function (m) {
      if (p.college_id && +m.college_id !== +p.college_id) return false;
      if (p.keyword && !contains(m.name, p.keyword) && !contains(m.major_no, p.keyword)) return false;
      return true;
    });
    return ok(rows);
  };
  routes['POST /majors'] = function (p, body) {
    if (!body.major_no || !body.name || !body.college_id) return fail('专业编号、名称和所属学院不能为空');
    if (db.majors.some(function (m) { return m.major_no === body.major_no; })) return fail('专业编号已存在');
    var m = { id: nextId(db.majors), major_no: body.major_no, name: body.name, college_id: +body.college_id };
    db.majors.push(m); save();
    return ok(m);
  };
  routes['PUT /majors/:id'] = function (p, body) {
    var m = majorById(p.id);
    if (!m) return fail('专业不存在', 404);
    if (!body.major_no || !body.name || !body.college_id) return fail('专业编号、名称和所属学院不能为空');
    if (db.majors.some(function (x) { return x.major_no === body.major_no && x.id !== m.id; })) return fail('专业编号已存在');
    m.major_no = body.major_no; m.name = body.name; m.college_id = +body.college_id; save();
    return ok(m);
  };
  routes['DELETE /majors/:id'] = function (p) {
    var m = majorById(p.id);
    if (!m) return fail('专业不存在', 404);
    if (db.classes.some(function (c) { return c.major_id === m.id; })) return fail('该专业下仍有关联班级，无法删除', 409);
    db.majors = db.majors.filter(function (x) { return x.id !== m.id; }); save();
    return ok({ deleted: m.id });
  };

  /* 班级 */
  routes['GET /classes'] = function (p) {
    var rows = db.classes.map(function (c) {
      var m = majorById(c.major_id);
      var col = m ? collegeById(m.college_id) : null;
      return {
        id: c.id, class_no: c.class_no, name: c.name,
        major_id: c.major_id, major_name: m ? m.name : '-',
        college_id: col ? col.id : null, college_name: col ? col.name : '-',
        grade_year: c.grade_year,
        student_count: db.students.filter(function (s) { return s.class_id === c.id; }).length
      };
    }).filter(function (c) {
      if (p.major_id && +c.major_id !== +p.major_id) return false;
      if (p.college_id && +c.college_id !== +p.college_id) return false;
      if (p.keyword && !contains(c.name, p.keyword) && !contains(c.class_no, p.keyword)) return false;
      return true;
    });
    return ok(rows);
  };
  routes['POST /classes'] = function (p, body) {
    if (!body.class_no || !body.name || !body.major_id) return fail('班级编号、名称和所属专业不能为空');
    if (db.classes.some(function (c) { return c.class_no === body.class_no; })) return fail('班级编号已存在');
    var c = {
      id: nextId(db.classes), class_no: body.class_no, name: body.name,
      major_id: +body.major_id, grade_year: +body.grade_year || 2022
    };
    db.classes.push(c); save();
    return ok(c);
  };
  routes['PUT /classes/:id'] = function (p, body) {
    var c = classById(p.id);
    if (!c) return fail('班级不存在', 404);
    if (!body.class_no || !body.name || !body.major_id) return fail('班级编号、名称和所属专业不能为空');
    if (db.classes.some(function (x) { return x.class_no === body.class_no && x.id !== c.id; })) return fail('班级编号已存在');
    c.class_no = body.class_no; c.name = body.name; c.major_id = +body.major_id;
    c.grade_year = +body.grade_year || c.grade_year;
    save();
    return ok(c);
  };
  routes['DELETE /classes/:id'] = function (p) {
    var c = classById(p.id);
    if (!c) return fail('班级不存在', 404);
    if (db.students.some(function (s) { return s.class_id === c.id; })) return fail('该班级下仍有学生，无法删除', 409);
    db.classes = db.classes.filter(function (x) { return x.id !== c.id; }); save();
    return ok({ deleted: c.id });
  };

  /* 教师 */
  routes['GET /teachers'] = function (p) {
    var rows = db.teachers.map(function (t) {
      var col = collegeById(t.college_id);
      return {
        id: t.id, teacher_no: t.teacher_no, name: t.name, gender: t.gender,
        title: t.title, phone: t.phone, college_id: t.college_id,
        college_name: col ? col.name : '-',
        course_count: db.courses.filter(function (c) { return c.teacher_id === t.id; }).length
      };
    }).filter(function (t) {
      if (p.keyword && !contains(t.name, p.keyword) && !contains(t.teacher_no, p.keyword)) return false;
      if (p.college_id && +t.college_id !== +p.college_id) return false;
      return true;
    });
    return ok(rows);
  };
  routes['POST /teachers'] = function (p, body) {
    if (!body.teacher_no || !body.name) return fail('教师编号和姓名不能为空');
    if (db.teachers.some(function (t) { return t.teacher_no === body.teacher_no; })) return fail('教师编号已存在');
    var t = {
      id: nextId(db.teachers), teacher_no: body.teacher_no, name: body.name,
      gender: body.gender || '男', title: body.title || '讲师',
      phone: body.phone || '', college_id: +body.college_id || 1
    };
    db.teachers.push(t); save();
    return ok(t);
  };
  routes['PUT /teachers/:id'] = function (p, body) {
    var t = teacherById(p.id);
    if (!t) return fail('教师不存在', 404);
    if (!body.teacher_no || !body.name) return fail('教师编号和姓名不能为空');
    if (db.teachers.some(function (x) { return x.teacher_no === body.teacher_no && x.id !== t.id; })) return fail('教师编号已存在');
    t.teacher_no = body.teacher_no; t.name = body.name;
    t.gender = body.gender || t.gender; t.title = body.title || t.title;
    t.phone = body.phone || ''; t.college_id = +body.college_id || t.college_id;
    save();
    return ok(t);
  };
  routes['DELETE /teachers/:id'] = function (p) {
    var t = teacherById(p.id);
    if (!t) return fail('教师不存在', 404);
    if (db.courses.some(function (c) { return c.teacher_id === t.id; })) return fail('该教师仍承担授课任务，无法删除', 409);
    db.teachers = db.teachers.filter(function (x) { return x.id !== t.id; }); save();
    return ok({ deleted: t.id });
  };

  /* 课程 */
  routes['GET /courses'] = function (p) {
    var rows = db.courses.map(function (c) {
      var t = teacherById(c.teacher_id);
      return {
        id: c.id, course_no: c.course_no, name: c.name, credit: c.credit,
        hours: c.hours, teacher_id: c.teacher_id, teacher_name: t ? t.name : '-',
        enroll_count: db.enrollments.filter(function (e) { return e.course_id === c.id; }).length
      };
    }).filter(function (c) {
      if (p.keyword && !contains(c.name, p.keyword) && !contains(c.course_no, p.keyword)) return false;
      if (p.teacher_id && +c.teacher_id !== +p.teacher_id) return false;
      return true;
    });
    return ok(paginate(rows, p));
  };
  routes['POST /courses'] = function (p, body) {
    if (!body.course_no || !body.name) return fail('课程编号和课程名称不能为空');
    if (db.courses.some(function (c) { return c.course_no === body.course_no; })) return fail('课程编号已存在');
    var credit = Number(body.credit);
    if (isNaN(credit) || credit <= 0 || credit > 10) return fail('学分需在 0~10 之间');
    var c = {
      id: nextId(db.courses), course_no: body.course_no, name: body.name,
      credit: credit, hours: +body.hours || 48, teacher_id: +body.teacher_id || null
    };
    db.courses.push(c); save();
    return ok(c);
  };
  routes['PUT /courses/:id'] = function (p, body) {
    var c = courseById(p.id);
    if (!c) return fail('课程不存在', 404);
    if (!body.course_no || !body.name) return fail('课程编号和课程名称不能为空');
    if (db.courses.some(function (x) { return x.course_no === body.course_no && x.id !== c.id; })) return fail('课程编号已存在');
    var credit = Number(body.credit);
    if (isNaN(credit) || credit <= 0 || credit > 10) return fail('学分需在 0~10 之间');
    c.course_no = body.course_no; c.name = body.name; c.credit = credit;
    c.hours = +body.hours || c.hours;
    c.teacher_id = body.teacher_id ? +body.teacher_id : null;
    save();
    return ok(c);
  };
  routes['DELETE /courses/:id'] = function (p) {
    var c = courseById(p.id);
    if (!c) return fail('课程不存在', 404);
    if (db.enrollments.some(function (e) { return e.course_id === c.id; })) return fail('该课程已有选课记录，无法删除', 409);
    db.courses = db.courses.filter(function (x) { return x.id !== c.id; }); save();
    return ok({ deleted: c.id });
  };

  /* 学期 */
  routes['GET /semesters'] = function () {
    return ok(db.semesters.map(function (s) {
      return {
        id: s.id, semester_no: s.semester_no, name: s.name,
        start_date: s.start_date, end_date: s.end_date, is_current: s.is_current,
        enroll_count: db.enrollments.filter(function (e) { return e.semester_id === s.id; }).length
      };
    }));
  };
  routes['POST /semesters'] = function (p, body) {
    if (!body.semester_no || !body.name) return fail('学期代码和学期名称不能为空');
    if (db.semesters.some(function (s) { return s.semester_no === body.semester_no; })) return fail('学期代码已存在');
    var s = {
      id: nextId(db.semesters), semester_no: body.semester_no, name: body.name,
      start_date: body.start_date || '', end_date: body.end_date || '',
      is_current: body.is_current ? 1 : 0
    };
    if (s.is_current) db.semesters.forEach(function (x) { x.is_current = 0; });
    db.semesters.push(s); save();
    return ok(s);
  };
  routes['PUT /semesters/:id'] = function (p, body) {
    var s = semesterById(p.id);
    if (!s) return fail('学期不存在', 404);
    if (!body.semester_no || !body.name) return fail('学期代码和学期名称不能为空');
    if (db.semesters.some(function (x) { return x.semester_no === body.semester_no && x.id !== s.id; })) return fail('学期代码已存在');
    s.semester_no = body.semester_no; s.name = body.name;
    s.start_date = body.start_date || ''; s.end_date = body.end_date || '';
    if (body.is_current) {
      db.semesters.forEach(function (x) { x.is_current = 0; });
      s.is_current = 1;
    } else {
      s.is_current = 0;
    }
    save();
    return ok(s);
  };
  routes['DELETE /semesters/:id'] = function (p) {
    var s = semesterById(p.id);
    if (!s) return fail('学期不存在', 404);
    if (db.enrollments.some(function (e) { return e.semester_id === s.id; })) return fail('该学期已有选课记录，无法删除', 409);
    db.semesters = db.semesters.filter(function (x) { return x.id !== s.id; }); save();
    return ok({ deleted: s.id });
  };

  /* 选课记录 */
  function enrichEnrollment(e) {
    var s = studentById(e.student_id);
    var c = courseById(e.course_id);
    var sem = semesterById(e.semester_id);
    var cls = s ? classById(s.class_id) : null;
    var g = gradeByEnrollment(e.id);
    return {
      id: e.id,
      student_id: e.student_id,
      student_no: s ? s.student_no : '-',
      student_name: s ? s.name : '-',
      class_id: s ? s.class_id : null,
      class_name: cls ? cls.name : '-',
      course_id: e.course_id,
      course_no: c ? c.course_no : '-',
      course_name: c ? c.name : '-',
      credit: c ? c.credit : 0,
      semester_id: e.semester_id,
      semester_name: sem ? sem.name : '-',
      created_at: e.created_at,
      regular_score: g ? g.regular_score : null,
      exam_score: g ? g.exam_score : null,
      total_score: g ? g.total_score : null,
      has_grade: !!g
    };
  }

  routes['GET /enrollments'] = function (p) {
    var rows = db.enrollments.map(enrichEnrollment).filter(function (e) {
      if (p.student_id && +e.student_id !== +p.student_id) return false;
      if (p.course_id && +e.course_id !== +p.course_id) return false;
      if (p.semester_id && +e.semester_id !== +p.semester_id) return false;
      if (p.class_id && +e.class_id !== +p.class_id) return false;
      if (p.keyword && !contains(e.student_no, p.keyword) && !contains(e.student_name, p.keyword)) return false;
      return true;
    });
    return ok(paginate(rows, p));
  };

  routes['POST /enrollments'] = function (p, body) {
    if (!body.student_id) return fail('请选择学生');
    if (!body.course_id) return fail('请选择课程');
    if (!body.semester_id) return fail('请选择学期');
    var dup = db.enrollments.filter(function (e) {
      return e.student_id === +body.student_id &&
             e.course_id === +body.course_id &&
             e.semester_id === +body.semester_id;
    })[0];
    if (dup) return fail('该学生在该学期已选修此课程，不能重复选课', 409);
    var e = {
      id: nextId(db.enrollments),
      student_id: +body.student_id,
      course_id: +body.course_id,
      semester_id: +body.semester_id,
      created_at: new Date().toISOString().slice(0, 10)
    };
    db.enrollments.push(e); save();
    return ok(enrichEnrollment(e));
  };

  routes['DELETE /enrollments/:id'] = function (p) {
    var e = db.enrollments.filter(function (x) { return x.id === +p.id; })[0];
    if (!e) return fail('选课记录不存在', 404);
    if (gradeByEnrollment(e.id)) return fail('该选课记录已录入成绩，请先删除成绩', 409);
    db.enrollments = db.enrollments.filter(function (x) { return x.id !== e.id; }); save();
    return ok({ deleted: e.id });
  };

  /* 成绩 */
  routes['GET /grades'] = function (p) {
    var rows = db.enrollments.map(enrichEnrollment).filter(function (e) {
      if (p.student_id && +e.student_id !== +p.student_id) return false;
      if (p.course_id && +e.course_id !== +p.course_id) return false;
      if (p.semester_id && +e.semester_id !== +p.semester_id) return false;
      if (p.class_id && +e.class_id !== +p.class_id) return false;
      if (p.keyword && !contains(e.student_no, p.keyword) && !contains(e.student_name, p.keyword)) return false;
      if (p.only_graded === '1' && !e.has_grade) return false;
      if (p.only_graded === '0' && e.has_grade) return false;
      if (p.min_score !== undefined && p.min_score !== '' && (e.total_score === null || e.total_score < +p.min_score)) return false;
      if (p.max_score !== undefined && p.max_score !== '' && (e.total_score === null || e.total_score > +p.max_score)) return false;
      return true;
    });
    return ok(paginate(rows, p));
  };

  routes['PUT /grades/:id'] = function (p, body) {
    var e = db.enrollments.filter(function (x) { return x.id === +p.id; })[0];
    if (!e) return fail('选课记录不存在', 404);
    var regular = Number(body.regular_score);
    var exam = Number(body.exam_score);
    if (body.regular_score === '' || body.regular_score === null || isNaN(regular)) return fail('平时分不能为空');
    if (body.exam_score === '' || body.exam_score === null || isNaN(exam)) return fail('考试分不能为空');
    if (regular < 0 || regular > 100) return fail('平时分需在 0~100 之间');
    if (exam < 0 || exam > 100) return fail('考试分需在 0~100 之间');
    var total = body.total_score !== undefined && body.total_score !== '' && body.total_score !== null
      ? Number(body.total_score)
      : Math.round(regular * 0.4 + exam * 0.6);
    if (isNaN(total) || total < 0 || total > 100) return fail('总评成绩需在 0~100 之间');

    var g = gradeByEnrollment(e.id);
    if (g) {
      g.regular_score = regular; g.exam_score = exam; g.total_score = total;
    } else {
      db.grades.push({ enrollment_id: e.id, regular_score: regular, exam_score: exam, total_score: total });
    }
    save();
    return ok(enrichEnrollment(e));
  };

  /* ---------- 统计 ---------- */

  routes['GET /stats/overview'] = function () {
    var totals = db.grades.map(function (g) { return g.total_score; });
    var avg = totals.length ? totals.reduce(function (a, b) { return a + b; }, 0) / totals.length : 0;
    var pass = totals.filter(function (t) { return t >= 60; }).length;
    return ok({
      student_count: db.students.length,
      class_count: db.classes.length,
      course_count: db.courses.length,
      teacher_count: db.teachers.length,
      enrollment_count: db.enrollments.length,
      avg_score: Math.round(avg * 10) / 10,
      pass_rate: totals.length ? Math.round(pass / totals.length * 1000) / 10 : 0,
      current_semester: (db.semesters.filter(function (s) { return s.is_current; })[0] || {}).name || '-'
    });
  };

  routes['GET /stats/student-count'] = function (p) {
    var by = p.by || 'college';
    var rows = [];
    if (by === 'college') {
      db.colleges.forEach(function (col) {
        var count = 0;
        db.students.forEach(function (s) {
          var c = classById(s.class_id);
          var m = c ? majorById(c.major_id) : null;
          if (m && m.college_id === col.id) count++;
        });
        rows.push({ label: col.name, value: count });
      });
    } else if (by === 'major') {
      db.majors.forEach(function (m) {
        var count = 0;
        db.students.forEach(function (s) {
          var c = classById(s.class_id);
          if (c && c.major_id === m.id) count++;
        });
        rows.push({ label: m.name, value: count });
      });
    } else {
      db.classes.forEach(function (c) {
        rows.push({
          label: c.name,
          value: db.students.filter(function (s) { return s.class_id === c.id; }).length
        });
      });
    }
    return ok(rows);
  };

  function filteredEnrollments(p) {
    return db.enrollments.map(enrichEnrollment).filter(function (e) {
      if (p.semester_id && +e.semester_id !== +p.semester_id) return false;
      if (p.course_id && +e.course_id !== +p.course_id) return false;
      if (p.class_id && +e.class_id !== +p.class_id) return false;
      return e.has_grade;
    });
  }

  routes['GET /stats/grade-distribution'] = function (p) {
    var rows = filteredEnrollments(p);
    var bands = [
      { label: '90~100 优秀', min: 90, max: 100 },
      { label: '80~89 良好', min: 80, max: 89 },
      { label: '70~79 中等', min: 70, max: 79 },
      { label: '60~69 及格', min: 60, max: 69 },
      { label: '0~59 不及格', min: 0, max: 59 }
    ];
    var result = bands.map(function (b) {
      return {
        label: b.label,
        value: rows.filter(function (e) { return e.total_score >= b.min && e.total_score <= b.max; }).length
      };
    });
    return ok({ total: rows.length, bands: result });
  };

  routes['GET /stats/course-average'] = function (p) {
    var rows = filteredEnrollments(p);
    var map = {};
    rows.forEach(function (e) {
      if (!map[e.course_id]) {
        map[e.course_id] = { course_id: e.course_id, label: e.course_name, sum: 0, count: 0, pass: 0 };
      }
      map[e.course_id].sum += e.total_score;
      map[e.course_id].count++;
      if (e.total_score >= 60) map[e.course_id].pass++;
    });
    var list = Object.keys(map).map(function (k) {
      var m = map[k];
      return {
        course_id: m.course_id,
        label: m.label,
        avg: Math.round(m.sum / m.count * 10) / 10,
        count: m.count,
        pass_rate: Math.round(m.pass / m.count * 1000) / 10,
        max: Math.max.apply(null, rows.filter(function (e) { return e.course_id === m.course_id; }).map(function (e) { return e.total_score; })),
        min: Math.min.apply(null, rows.filter(function (e) { return e.course_id === m.course_id; }).map(function (e) { return e.total_score; }))
      };
    });
    list.sort(function (a, b) { return b.avg - a.avg; });
    return ok(list);
  };

  routes['GET /stats/grade-ranking'] = function (p) {
    var rows = filteredEnrollments(p);
    var map = {};
    rows.forEach(function (e) {
      if (!map[e.student_id]) {
        map[e.student_id] = {
          student_id: e.student_id,
          student_no: e.student_no,
          student_name: e.student_name,
          class_name: e.class_name,
          sum: 0, count: 0, credits: 0
        };
      }
      map[e.student_id].sum += e.total_score;
      map[e.student_id].count++;
      map[e.student_id].credits += e.credit;
    });
    var list = Object.keys(map).map(function (k) {
      var m = map[k];
      return {
        student_id: m.student_id,
        student_no: m.student_no,
        student_name: m.student_name,
        class_name: m.class_name,
        course_count: m.count,
        total_score: m.sum,
        avg_score: Math.round(m.sum / m.count * 10) / 10,
        gpa: Math.round(calcGPA(m.sum / m.count) * 100) / 100
      };
    });
    list.sort(function (a, b) { return b.avg_score - a.avg_score; });
    var limit = parseInt(p.limit, 10) || 20;
    list.slice(0, limit).forEach(function (item, i) { item.rank = i + 1; });
    return ok({ total: list.length, items: list.slice(0, limit) });
  };

  /* 平均分 -> 绩点（4.0 制） */
  function calcGPA(score) {
    if (score >= 90) return 4.0;
    if (score >= 85) return 3.7;
    if (score >= 82) return 3.3;
    if (score >= 78) return 3.0;
    if (score >= 75) return 2.7;
    if (score >= 72) return 2.3;
    if (score >= 68) return 2.0;
    if (score >= 64) return 1.5;
    if (score >= 60) return 1.0;
    return 0;
  }

  /* ---------- 匹配与分发 ---------- */

  function matchRoute(method, path) {
    // 1) 精确匹配
    var exact = routes[method + ' ' + path];
    if (exact) return { handler: exact, params: {} };

    // 2) 把路径中的数字段替换成 :id 模板再匹配
    var segs = path.split('/').filter(Boolean);
    for (var i = 0; i < segs.length; i++) {
      if (!/^\d+$/.test(segs[i])) continue;
      var candidate = segs.slice();
      candidate[i] = ':id';
      var handler = routes[method + ' /' + candidate.join('/')];
      if (handler) return { handler: handler, params: { id: segs[i] } };
    }

    return null;
  }

  function handle(method, path, params, body) {
    if (!db) load();
    var m = matchRoute(method, path);
    if (!m) {
      return fail('接口不存在：' + method + ' ' + path, 404);
    }
    var p = Object.assign({}, params || {}, m.params);
    try {
      return m.handler(p, body || {});
    } catch (e) {
      return fail('服务器内部错误：' + e.message, 500);
    }
  }

  global.MockServer = {
    handle: handle,
    reset: reset,
    reload: function () { db = null; load(); }
  };
})(window);
