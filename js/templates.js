(function () {
  'use strict';

  var STORAGE_KEY_USER = 'portfolioUser';
  var STORAGE_KEY_TEMPLATE = 'selectedTemplate';

  function getUser() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY_USER);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  var user = getUser();
  if (!user || !user.name) {
    window.location.href = 'login.html';
    return;
  }

  function setUserIndicator() {
    var name = user.name || 'Account';
    var initial = name.charAt(0).toUpperCase();
    var els = [
      document.getElementById('userInitial'),
      document.getElementById('userInitialMobile')
    ];
    var nameEls = [
      document.getElementById('userName'),
      document.getElementById('userNameMobile')
    ];
    els.forEach(function (el) {
      if (el) el.textContent = initial;
    });
    nameEls.forEach(function (el) {
      if (el) el.textContent = name;
    });
  }
  setUserIndicator();

  function selectTemplate(id, name) {
    try {
      localStorage.setItem(STORAGE_KEY_TEMPLATE, JSON.stringify({ id: id, name: name }));
      window.location.href = 'builder.html?new=1';
    } catch (e) {
      console.error('localStorage error', e);
      window.location.href = 'builder.html?new=1';
    }
  }

  document.querySelectorAll('.btn-select').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var card = this.closest('.template-card');
      if (!card) return;
      var id = card.getAttribute('data-template-id');
      var name = card.getAttribute('data-template-name');
      if (id && name) selectTemplate(id, name);
    });
  });
})();
