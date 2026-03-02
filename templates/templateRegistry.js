/**
 * Template registry: canonical list of portfolio templates.
 * Add new templates here; use same id in templates.html and in CSS.
 */
(function (window) {
  'use strict';

  var TEMPLATES = {
    modern: {
      id: 'modern',
      name: 'Modern SaaS',
      description: 'Clean SaaS-style layout with soft gradients and clear sections.'
    },
    minimal: {
      id: 'minimal',
      name: 'Minimal Clean',
      description: 'Minimal portfolio with plenty of whitespace and simple typography.'
    },
    developer: {
      id: 'developer',
      name: 'Developer Dark',
      description: 'Dark theme with code-style accents and dev focus.'
    },
    creative: {
      id: 'creative',
      name: 'Creative Gradient',
      description: 'Bold gradients and creative visual style.'
    },
    glassmorphism: {
      id: 'glassmorphism',
      name: 'Glassmorphism',
      description: 'Futuristic glass effect with backdrop blur and sleek typography.'
    }
  };

  var LEGACY_IDS = {
    'modern-developer': 'modern',
    'glass': 'glassmorphism',
    'startup-style': 'modern',
    'startup': 'modern',
    'futuristic': 'glassmorphism',
    'minimal-student': 'minimal',
    'dark-tech': 'developer',
    'creative-designer': 'creative'
  };

  function getTemplate(id) {
    var key = (id || '').toLowerCase().trim();
    if (LEGACY_IDS[key]) key = LEGACY_IDS[key];
    return TEMPLATES[key] || TEMPLATES.modern;
  }

  function normalizeTemplateId(id) {
    var t = getTemplate(id);
    return t ? t.id : 'modern';
  }

  function getAllTemplates() {
    return Object.keys(TEMPLATES).map(function (k) { return TEMPLATES[k]; });
  }

  window.TemplateRegistry = {
    TEMPLATES: TEMPLATES,
    LEGACY_IDS: LEGACY_IDS,
    getTemplate: getTemplate,
    normalizeTemplateId: normalizeTemplateId,
    getAllTemplates: getAllTemplates
  };
})(window);
