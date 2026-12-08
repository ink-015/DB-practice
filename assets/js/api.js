/* =========================================================
   api.js - 前端与后端的数据通道
   ---------------------------------------------------------
   约定：所有页面只通过 Api.* 调用数据，不直接写 fetch。
   后端（成员A）按 docs/API接口约定.md 实现同名路由即可，
   前端无需改动。

   两种运行模式（config.js 中 USE_MOCK 控制）：
     true  -> 使用内置模拟数据，页面可独立演示（后端未就绪时）
     false -> 走真实 HTTP 请求，连接 Flask/Django 后端
   ========================================================= */

(function (global) {
  'use strict';

  var CONFIG = global.APP_CONFIG || {};
  var USE_MOCK = CONFIG.USE_MOCK !== false;
  var BASE_URL = CONFIG.BASE_URL || '/api';
  var TOKEN_KEY = 'sms_token';
  var USER_KEY = 'sms_user';

  /* ---------- token / 用户信息 ---------- */

  function getToken() { return localStorage.getItem(TOKEN_KEY) || ''; }
  function setToken(t) { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); }

  function getUser() {
    try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); }
    catch (e) { return null; }
  }
  function setUser(u) { u ? localStorage.setItem(USER_KEY, JSON.stringify(u)) : localStorage.removeItem(USER_KEY); }

  function isLoggedIn() { return !!getToken(); }

  function logout() {
    setToken(null);
    setUser(null);
    location.href = 'login.html';
  }

  /* ---------- 统一错误对象 ---------- */

  function ApiError(message, status, payload) {
    var err = new Error(message);
    err.name = 'ApiError';
    err.status = status;
    err.payload = payload;
    return err;
  }

  /* ---------- 真实 HTTP 请求 ---------- */

  function buildQuery(params) {
    if (!params) return '';
    var parts = [];
    Object.keys(params).forEach(function (k) {
      var v = params[k];
      if (v === undefined || v === null || v === '') return;
      parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v));
    });
    return parts.length ? '?' + parts.join('&') : '';
  }

  function http(method, path, params, body) {
    var url = BASE_URL + path + buildQuery(params);
    var opts = {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin'
    };
    var token = getToken();
    if (token) opts.headers['Authorization'] = 'Bearer ' + token;

    if (body !== undefined && body !== null) {
      opts.body = JSON.stringify(body);
    }

    return fetch(url, opts).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) { data = { message: text }; }

        if (res.status === 401) {
          setToken(null);
          setUser(null);
          if (!/login\.html/.test(location.pathname)) location.href = 'login.html';
          throw ApiError('登录已失效，请重新登录', 401, data);
        }
        if (!res.ok) {
          var msg = (data && (data.message || data.error)) || ('请求失败（HTTP ' + res.status + '）');
          throw ApiError(msg, res.status, data);
        }
        // 后端统一返回 {code, message, data}
        if (data && typeof data === 'object' && 'code' in data) {
          if (data.code !== 0) throw ApiError(data.message || '操作失败', res.status, data);
          return data.data;
        }
        return data;
      });
    });
  }

  /* ---------- 统一入口 ---------- */

  function request(method, path, params, body) {
    if (USE_MOCK) {
      return global.MockServer.handle(method, path, params, body);
    }
    return http(method, path, params, body);
  }

  var Api = {
    get: function (path, params) { return request('GET', path, params); },
    post: function (path, body) { return request('POST', path, null, body || {}); },
    put: function (path, body) { return request('PUT', path, null, body || {}); },
    del: function (path, params) { return request('DELETE', path, params); },

    /* ---- 账户 ---- */
    login: function (username, password) {
      return request('POST', '/auth/login', null, { username: username, password: password })
        .then(function (res) {
          setToken(res.token);
          setUser(res.user);
          return res;
        });
    },
    register: function (payload) { return request('POST', '/auth/register', null, payload); },
    logoutApi: function () { return request('POST', '/auth/logout'); },
    me: function () { return request('GET', '/auth/me'); },

    /* ---- 学生 ---- */
    listStudents: function (p) { return request('GET', '/students', p); },
    createStudent: function (d) { return request('POST', '/students', null, d); },
    updateStudent: function (id, d) { return request('PUT', '/students/' + id, null, d); },
    deleteStudent: function (id, force) { return request('DELETE', '/students/' + id, force ? { force: 1 } : null); },

    /* ---- 学院 / 专业 / 班级 ---- */
    listColleges: function (p) { return request('GET', '/colleges', p); },
    createCollege: function (d) { return request('POST', '/colleges', null, d); },
    updateCollege: function (id, d) { return request('PUT', '/colleges/' + id, null, d); },
    deleteCollege: function (id) { return request('DELETE', '/colleges/' + id); },

    listMajors: function (p) { return request('GET', '/majors', p); },
    createMajor: function (d) { return request('POST', '/majors', null, d); },
    updateMajor: function (id, d) { return request('PUT', '/majors/' + id, null, d); },
    deleteMajor: function (id) { return request('DELETE', '/majors/' + id); },

    listClasses: function (p) { return request('GET', '/classes', p); },
    createClass: function (d) { return request('POST', '/classes', null, d); },
    updateClass: function (id, d) { return request('PUT', '/classes/' + id, null, d); },
    deleteClass: function (id) { return request('DELETE', '/classes/' + id); },

    /* ---- 教师 ---- */
    listTeachers: function (p) { return request('GET', '/teachers', p); },
    createTeacher: function (d) { return request('POST', '/teachers', null, d); },
    updateTeacher: function (id, d) { return request('PUT', '/teachers/' + id, null, d); },
    deleteTeacher: function (id) { return request('DELETE', '/teachers/' + id); },

    /* ---- 课程 ---- */
    listCourses: function (p) { return request('GET', '/courses', p); },
    createCourse: function (d) { return request('POST', '/courses', null, d); },
    updateCourse: function (id, d) { return request('PUT', '/courses/' + id, null, d); },
    deleteCourse: function (id) { return request('DELETE', '/courses/' + id); },

    /* ---- 学期 ---- */
    listSemesters: function (p) { return request('GET', '/semesters', p); },
    createSemester: function (d) { return request('POST', '/semesters', null, d); },
    updateSemester: function (id, d) { return request('PUT', '/semesters/' + id, null, d); },
    deleteSemester: function (id) { return request('DELETE', '/semesters/' + id); },

    /* ---- 选课 ---- */
    listEnrollments: function (p) { return request('GET', '/enrollments', p); },
    createEnrollment: function (d) { return request('POST', '/enrollments', null, d); },
    deleteEnrollment: function (id) { return request('DELETE', '/enrollments/' + id); },

    /* ---- 成绩 ---- */
    listGrades: function (p) { return request('GET', '/grades', p); },
    saveGrade: function (enrollId, d) { return request('PUT', '/grades/' + enrollId, null, d); },

    /* ---- 统计 ---- */
    overview: function () { return request('GET', '/stats/overview'); },
    studentCount: function (p) { return request('GET', '/stats/student-count', p); },
    gradeDistribution: function (p) { return request('GET', '/stats/grade-distribution', p); },
    courseAverage: function (p) { return request('GET', '/stats/course-average', p); },
    gradeRanking: function (p) { return request('GET', '/stats/grade-ranking', p); },

    /* ---- 工具 ---- */
    getToken: getToken,
    setToken: setToken,
    getUser: getUser,
    setUser: setUser,
    isLoggedIn: isLoggedIn,
    logout: logout,
    isMock: function () { return USE_MOCK; }
  };

  global.Api = Api;
})(window);
