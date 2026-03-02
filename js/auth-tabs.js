/**
 * Tab switching for auth.html (Login | Sign up).
 */
(function () {
  'use strict';

  var tabs = document.querySelectorAll('.auth-tab');
  var panels = document.querySelectorAll('.auth-panel');
  var indicator = document.querySelector('.auth-tab-indicator');

  function setTab(activeTab) {
    var tabName = activeTab.getAttribute('data-tab');
    tabs.forEach(function (t) {
      t.classList.remove('active');
      t.setAttribute('aria-selected', t === activeTab ? 'true' : 'false');
    });
    panels.forEach(function (p) {
      var isActive = p.id === 'panel-' + tabName;
      p.classList.toggle('active', isActive);
      p.hidden = !isActive;
    });
    activeTab.classList.add('active');
    if (indicator) {
      var tabRect = activeTab.getBoundingClientRect();
      var listRect = activeTab.closest('.auth-tabs').getBoundingClientRect();
      indicator.style.width = tabRect.width + 'px';
      indicator.style.transform = 'translateX(' + (tabRect.left - listRect.left) + 'px)';
    }
  }

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      setTab(tab);
    });
  });

  var hash = (window.location.hash || '').replace('#', '');
  if (hash === 'signup') {
    var signupTab = document.querySelector('.auth-tab[data-tab="signup"]');
    if (signupTab) setTab(signupTab);
  }

  if (indicator && tabs.length) {
    var first = document.querySelector('.auth-tab.active') || tabs[0];
    setTab(first);
  }
})();
