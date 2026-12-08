/* =========================================================
   mock-data.js - 模拟数据种子
   ---------------------------------------------------------
   仅在 APP_CONFIG.USE_MOCK = true 时使用。
   字段命名与 docs/API接口约定.md 保持一致，后端就绪后
   把 config.js 的 USE_MOCK 改成 false 即可切换到真实数据。
   ========================================================= */

(function (global) {
  'use strict';

  /* 固定种子的伪随机，保证每次打开数据一致、可复现演示 */
  var seed = 20251206;
  function rnd() {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  }
  function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
  function intBetween(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }

  var SURNAMES = ['张', '王', '李', '赵', '陈', '刘', '杨', '黄', '周', '吴', '徐', '孙', '马', '朱', '胡', '郭', '林', '何', '高', '罗'];
  var GIVEN = ['伟', '芳', '娜', '敏', '静', '丽', '强', '磊', '军', '洋', '勇', '艳', '杰', '娟', '涛', '明', '超', '秀英', '霞', '平', '刚', '桂英', '思远', '雨萱', '梓涵', '浩然', '欣怡', '宇轩', '诗琪', '俊杰'];

  var colleges = [
    { id: 1, college_no: 'C01', name: '计算机学院' },
    { id: 2, college_no: 'C02', name: '电子信息学院' },
    { id: 3, college_no: 'C03', name: '经济管理学院' }
  ];

  var majors = [
    { id: 1, major_no: 'M0101', name: '软件工程', college_id: 1 },
    { id: 2, major_no: 'M0102', name: '计算机科学与技术', college_id: 1 },
    { id: 3, major_no: 'M0201', name: '通信工程', college_id: 2 },
    { id: 4, major_no: 'M0202', name: '电子信息工程', college_id: 2 },
    { id: 5, major_no: 'M0301', name: '工商管理', college_id: 3 },
    { id: 6, major_no: 'M0302', name: '会计学', college_id: 3 }
  ];

  var classes = [];
  var classId = 1;
  majors.forEach(function (m) {
    ['2201', '2202'].forEach(function (no) {
      classes.push({
        id: classId++,
        class_no: m.major_no.slice(1) + no,
        name: m.name.slice(0, 2) + no + '班',
        major_id: m.id,
        grade_year: 2022
      });
    });
  });

  var teachers = [];
  var teacherNames = ['周建国', '吴海涛', '徐丽华', '孙志远', '马晓东', '朱文静', '胡明哲', '郭雅琴'];
  teacherNames.forEach(function (n, i) {
    teachers.push({
      id: i + 1,
      teacher_no: 'T' + String(1001 + i),
      name: n,
      gender: i % 3 === 1 ? '女' : '男',
      title: pick(['教授', '副教授', '讲师']),
      phone: '138' + String(intBetween(10000000, 99999999)),
      college_id: (i % 3) + 1
    });
  });

  var courses = [
    { id: 1, course_no: 'CS101', name: '程序设计基础', credit: 4, hours: 64, teacher_id: 1 },
    { id: 2, course_no: 'CS102', name: '数据结构与算法', credit: 4, hours: 64, teacher_id: 2 },
    { id: 3, course_no: 'CS201', name: '数据库系统原理', credit: 3, hours: 48, teacher_id: 3 },
    { id: 4, course_no: 'CS202', name: '计算机网络', credit: 3, hours: 48, teacher_id: 4 },
    { id: 5, course_no: 'CS301', name: '软件工程导论', credit: 2, hours: 32, teacher_id: 1 },
    { id: 6, course_no: 'EE101', name: '电路分析基础', credit: 4, hours: 64, teacher_id: 5 },
    { id: 7, course_no: 'EE201', name: '信号与系统', credit: 3, hours: 48, teacher_id: 6 },
    { id: 8, course_no: 'EE202', name: '数字信号处理', credit: 3, hours: 48, teacher_id: 5 },
    { id: 9, course_no: 'BA101', name: '管理学原理', credit: 3, hours: 48, teacher_id: 7 },
    { id: 10, course_no: 'BA102', name: '微观经济学', credit: 3, hours: 48, teacher_id: 8 },
    { id: 11, course_no: 'BA201', name: '会计学基础', credit: 3, hours: 48, teacher_id: 7 },
    { id: 12, course_no: 'BA202', name: '统计学概论', credit: 2, hours: 32, teacher_id: 8 }
  ];

  var semesters = [
    { id: 1, semester_no: '2024-2025-1', name: '2024-2025学年第一学期', start_date: '2024-09-01', end_date: '2025-01-15', is_current: 0 },
    { id: 2, semester_no: '2024-2025-2', name: '2024-2025学年第二学期', start_date: '2025-02-17', end_date: '2025-07-05', is_current: 0 },
    { id: 3, semester_no: '2025-2026-1', name: '2025-2026学年第一学期', start_date: '2025-09-01', end_date: '2026-01-18', is_current: 1 }
  ];

  /* 学生：每个班 4~6 人 */
  var students = [];
  var studentId = 1;
  classes.forEach(function (c) {
    var count = intBetween(4, 6);
    for (var i = 0; i < count; i++) {
      var name = pick(SURNAMES) + pick(GIVEN);
      students.push({
        id: studentId,
        student_no: '2022' + String(c.id).padStart(2, '0') + String(i + 1).padStart(2, '0'),
        name: name,
        gender: rnd() < 0.5 ? '男' : '女',
        phone: '139' + String(intBetween(10000000, 99999999)),
        class_id: c.id,
        enroll_date: '2022-09-01',
        status: '在读'
      });
      studentId++;
    }
  });

  /* 选课 + 成绩：按专业对口课程，每人选 3~4 门 */
  var majorCourseMap = {
    1: [1, 2, 3, 5], 2: [1, 2, 3, 4],
    3: [1, 6, 7, 8], 4: [1, 6, 7, 8],
    5: [9, 10, 11, 12], 6: [9, 10, 11, 12]
  };
  var classById = {};
  classes.forEach(function (c) { classById[c.id] = c; });
  var majorById = {};
  majors.forEach(function (m) { majorById[m.id] = m; });

  var enrollments = [];
  var grades = [];
  var enrollId = 1;
  students.forEach(function (s) {
    var cls = classById[s.class_id];
    var courseIds = majorCourseMap[cls.major_id] || [];
    courseIds.forEach(function (cid) {
      if (rnd() < 0.18) return; // 少量学生未选该课，制造真实感
      var sem = pick([1, 2, 3]);
      var regular = intBetween(60, 98);
      var exam = intBetween(45, 97);
      var total = Math.round(regular * 0.4 + exam * 0.6);
      enrollments.push({
        id: enrollId,
        student_id: s.id,
        course_id: cid,
        semester_id: sem,
        created_at: '2025-09-0' + intBetween(1, 9)
      });
      grades.push({
        enrollment_id: enrollId,
        regular_score: regular,
        exam_score: exam,
        total_score: total
      });
      enrollId++;
    });
  });

  var users = [
    { id: 1, username: 'admin', password_hash: 'admin123', real_name: '系统管理员', created_at: '2025-09-01 09:00:00' },
    { id: 2, username: 'teacher01', password_hash: '123456', real_name: '周建国', created_at: '2025-09-02 10:20:00' }
  ];

  global.MockSeed = {
    colleges: colleges,
    majors: majors,
    classes: classes,
    teachers: teachers,
    courses: courses,
    semesters: semesters,
    students: students,
    enrollments: enrollments,
    grades: grades,
    users: users
  };
})(window);
