/**
 * Auth logic for AI Portfolio Generator.
 * Uses localStorage: portfolioUsers (array), portfolioUser (current session).
 */
(function (window) {
  'use strict';

  var STORAGE_USERS = 'portfolioUsers';
  var STORAGE_CURRENT = 'portfolioUser';

  function generateId() {
    return String(Date.now()) + '-' + Math.random().toString(36).slice(2, 11);
  }

  function getUsers() {
    try {
      var raw = localStorage.getItem(STORAGE_USERS);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveUsers(users) {
    try {
      localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
      return true;
    } catch (e) {
      return false;
    }
  }

  function findUserByEmail(email) {
    var users = getUsers();
    var normalized = (email || '').trim().toLowerCase();
    for (var i = 0; i < users.length; i++) {
      if ((users[i].email || '').trim().toLowerCase() === normalized) return users[i];
    }
    return null;
  }

  function setCurrentUser(user) {
    try {
      var session = { name: user.name || '', email: user.email || '' };
      localStorage.setItem(STORAGE_CURRENT, JSON.stringify(session));
      return true;
    } catch (e) {
      return false;
    }
  }

  function validateEmail(email) {
    var re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test((email || '').trim());
  }

  function validateSignup(data) {
    var name = (data.name || '').trim();
    var email = (data.email || '').trim();
    var password = (data.password || '').trim();

    if (!name) return { ok: false, message: 'Name is required.' };
    if (!email) return { ok: false, message: 'Email is required.' };
    if (!validateEmail(email)) return { ok: false, message: 'Please enter a valid email.' };
    if (!password) return { ok: false, message: 'Password is required.' };
    if (password.length < 6) return { ok: false, message: 'Password must be at least 6 characters.' };

    var existing = findUserByEmail(email);
    if (existing) return { ok: false, message: 'An account with this email already exists.' };

    return { ok: true };
  }

  function validateLogin(data) {
    var email = (data.email || '').trim();
    var password = (data.password || '').trim();

    if (!email) return { ok: false, message: 'Email is required.' };
    if (!password) return { ok: false, message: 'Password is required.' };

    var user = findUserByEmail(email);
    if (!user) return { ok: false, message: 'Invalid email or password.' };
    if ((user.password || '') !== password) return { ok: false, message: 'Invalid email or password.' };

    return { ok: true, user: user };
  }

  function addUser(name, email, password) {
    var users = getUsers();
    var normalizedEmail = (email || '').trim().toLowerCase();
    if (findUserByEmail(email)) return { ok: false, message: 'An account with this email already exists.' };

    var user = {
      id: generateId(),
      name: (name || '').trim(),
      email: normalizedEmail,
      password: (password || '').trim()
    };
    users.push(user);
    if (!saveUsers(users)) return { ok: false, message: 'Could not save. Try again.' };
    return { ok: true, user: user };
  }

  function showError(container, message) {
    if (!container) return;
    var existing = container.querySelector('.form-error');
    if (existing) existing.remove();
    var el = document.createElement('p');
    el.className = 'form-error';
    el.setAttribute('role', 'alert');
    el.textContent = message;
    container.insertBefore(el, container.firstChild);
  }

  function clearError(container) {
    var el = container && container.querySelector('.form-error');
    if (el) el.remove();
  }

  function setButtonLoading(btn, loading) {
    if (!btn) return;
    if (loading) {
      btn.setAttribute('data-loading', 'true');
      btn.disabled = true;
    } else {
      btn.removeAttribute('data-loading');
      btn.disabled = false;
    }
  }

  function initSignupForm(options) {
    var form = document.getElementById(options.formId || 'signupForm');
    var errorContainer = options.errorContainer || form;
    var redirectUrl = options.redirectUrl || 'templates.html';

    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearError(errorContainer);

      var nameEl = form.querySelector('[name="name"]');
      var emailEl = form.querySelector('[name="email"]');
      var passwordEl = form.querySelector('[name="password"]');
      var submitBtn = form.querySelector('button[type="submit"]');

      var name = nameEl ? nameEl.value : '';
      var email = emailEl ? emailEl.value : '';
      var password = passwordEl ? passwordEl.value : '';

      var result = validateSignup({ name: name, email: email, password: password });
      if (!result.ok) {
        showError(errorContainer, result.message);
        return;
      }

      var addResult = addUser(name, email, password);
      if (!addResult.ok) {
        showError(errorContainer, addResult.message);
        return;
      }

      setButtonLoading(submitBtn, true);
      setCurrentUser(addResult.user);
      window.setTimeout(function () {
        window.location.href = redirectUrl;
      }, 400);
    });
  }

  function initLoginForm(options) {
    var form = document.getElementById(options.formId || 'loginForm');
    var errorContainer = options.errorContainer || form;
    var redirectUrl = options.redirectUrl || 'templates.html';

    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearError(errorContainer);

      var emailEl = form.querySelector('[name="email"]');
      var passwordEl = form.querySelector('[name="password"]');
      var submitBtn = form.querySelector('button[type="submit"]');

      var email = emailEl ? emailEl.value : '';
      var password = passwordEl ? passwordEl.value : '';

      var result = validateLogin({ email: email, password: password });
      if (!result.ok) {
        showError(errorContainer, result.message);
        return;
      }

      setButtonLoading(submitBtn, true);
      setCurrentUser(result.user);
      window.setTimeout(function () {
        window.location.href = redirectUrl;
      }, 400);
    });
  }

  function autoInit() {
    if (document.getElementById('signupForm')) initSignupForm({ redirectUrl: 'templates.html' });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoInit);
  } else {
    autoInit();
  }

  window.Auth = {
    getUsers: getUsers,
    findUserByEmail: findUserByEmail,
    setCurrentUser: setCurrentUser,
    validateSignup: validateSignup,
    validateLogin: validateLogin,
    addUser: addUser,
    showError: showError,
    clearError: clearError,
    setButtonLoading: setButtonLoading,
    initSignupForm: initSignupForm,
    initLoginForm: initLoginForm
  };
})(window);
