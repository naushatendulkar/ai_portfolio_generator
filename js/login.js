/**
 * Login form init: uses Auth for validation and redirect.
 * Attaches to #loginForm, shows loading state, redirects to templates.html on success.
 */
(function () {
  'use strict';

  function init() {
    if (typeof window.Auth === 'undefined') return;
    window.Auth.initLoginForm({
      formId: 'loginForm',
      redirectUrl: 'templates.html'
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
