/**
 * Preview page: render generated portfolio, allow inline edit, Publish.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'generatedPortfolio';
  var STORAGE_KEY_TEMPLATE = 'selectedTemplate';
  var container = document.getElementById('portfolioOutput');

  function getPortfolio() {
    if (window.PortfolioGenerator && window.PortfolioGenerator.getGenerated) {
      return window.PortfolioGenerator.getGenerated();
    }
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function getSelectedTemplate() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY_TEMPLATE);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  var data = getPortfolio();
  if (!data) {
    window.location.href = 'builder.html';
    return;
  }

  if (!data.templateId) {
    var selectedTemplate = getSelectedTemplate();
    if (selectedTemplate && selectedTemplate.id) {
      data.templateId = selectedTemplate.id;
      data.templateName = selectedTemplate.name || selectedTemplate.id;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (e) {}
    } else {
      data.templateId = 'modern';
      data.templateName = 'Modern SaaS';
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch (e) {}
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function renderProjects(projects) {
    if (!projects || !projects.length) return '';
    return '<ul class="preview-projects">' + projects.map(function (p) {
      return '<li class="preview-project"><strong class="editable" contenteditable="true" data-field="project-title">' + escapeHtml(p.title) + '</strong>' +
        (p.description ? '<p class="editable" contenteditable="true" data-field="project-desc">' + escapeHtml(p.description) + '</p>' : '') + '</li>';
    }).join('') + '</ul>';
  }

  function renderSkills(skills) {
    if (!skills || !skills.length) return '';
    return '<div class="preview-skills">' + skills.map(function (s) {
      return '<span class="preview-skill editable" contenteditable="true" data-field="skill">' + escapeHtml(s) + '</span>';
    }).join('') + '</div>';
  }

  var html;
  if (window.TemplateLoader && typeof window.TemplateLoader.renderPortfolio === 'function') {
    html = window.TemplateLoader.renderPortfolio(data, { editable: true });
  } else {
    html = '<div class="preview-hero preview-hero-' + (data.templateId || 'modern') + '">' +
      '<h1 class="preview-name editable" contenteditable="true" data-field="name">' + escapeHtml(data.name) + '</h1>' +
      '<p class="preview-role editable" contenteditable="true" data-field="role">' + escapeHtml(data.role) + '</p>' +
      '</div>' +
      '<div class="preview-body">' +
      '<section class="preview-section">' +
      '<h2 class="preview-section-title">About</h2>' +
      '<p class="preview-bio editable" contenteditable="true" data-field="bio">' + escapeHtml(data.bio) + '</p>' +
      '</section>' +
      (data.skills && data.skills.length ? '<section class="preview-section"><h2 class="preview-section-title">Skills</h2>' + renderSkills(data.skills) + '</section>' : '') +
      (data.skillsExplanation ? '<section class="preview-section"><h2 class="preview-section-title">Skills in depth</h2><p class="preview-skills-explanation editable" contenteditable="true" data-field="skillsExplanation">' + escapeHtml(data.skillsExplanation) + '</p></section>' : '') +
      (data.projects && data.projects.length ? '<section class="preview-section"><h2 class="preview-section-title">Projects</h2>' + renderProjects(data.projects) + '</section>' : '') +
      (data.education ? '<section class="preview-section"><h2 class="preview-section-title">Education</h2><p class="editable" contenteditable="true" data-field="education">' + escapeHtml(data.education) + '</p></section>' : '') +
      '<section class="preview-section preview-links">' +
      '<h2 class="preview-section-title">Connect</h2>' +
      '<div class="preview-links-inner">' +
      (data.github ? '<a href="' + escapeHtml(data.github) + '" target="_blank" rel="noopener" class="preview-link">GitHub</a>' : '') +
      (data.linkedin ? '<a href="' + escapeHtml(data.linkedin) + '" target="_blank" rel="noopener" class="preview-link">LinkedIn</a>' : '') +
      '</div></section>' +
      '</div>';
  }

  if (container) container.innerHTML = html;

  function saveEdits() {
    var updated = JSON.parse(JSON.stringify(data));
    var editables = document.querySelectorAll('.editable[data-field]');
    editables.forEach(function (el) {
      var field = el.getAttribute('data-field');
      if (field === 'name') updated.name = el.textContent.trim();
      if (field === 'role') updated.role = el.textContent.trim();
      if (field === 'bio') updated.bio = el.textContent.trim();
      if (field === 'education') updated.education = el.textContent.trim();
      if (field === 'skillsExplanation') updated.skillsExplanation = el.textContent.trim();
    });
    var skillEls = document.querySelectorAll('.preview-skill.editable');
    if (skillEls.length) {
      updated.skills = Array.prototype.map.call(skillEls, function (el) { return el.textContent.trim(); }).filter(Boolean);
    }
    var projectEls = document.querySelectorAll('.preview-project');
    if (projectEls.length && updated.projects) {
      projectEls.forEach(function (item, i) {
        var titleEl = item.querySelector('[data-field="project-title"]');
        var descEl = item.querySelector('[data-field="project-desc"]');
        if (updated.projects[i]) {
          if (titleEl) updated.projects[i].title = titleEl.textContent.trim();
          if (descEl) updated.projects[i].description = descEl.textContent.trim();
        }
      });
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {}
  }

  container && container.addEventListener('blur', function (e) {
    if (e.target.classList.contains('editable')) saveEdits();
  }, true);

  var isEditMode = false;
  function setEditMode(on) {
    isEditMode = on;
    document.body.classList.toggle('preview-edit-mode', on);
    var btn = document.getElementById('btnEditToggle');
    var btnMobile = document.getElementById('btnEditToggleMobile');
    if (btn) btn.textContent = on ? 'Done editing' : 'Edit';
    if (btnMobile) btnMobile.textContent = on ? 'Done editing' : 'Edit';
    if (on && container) {
      container.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  function toggleEditMode() {
    setEditMode(!isEditMode);
  }
  var btnEdit = document.getElementById('btnEditToggle');
  var btnEditMobile = document.getElementById('btnEditToggleMobile');
  if (btnEdit) btnEdit.addEventListener('click', toggleEditMode);
  if (btnEditMobile) btnEditMobile.addEventListener('click', toggleEditMode);

  function getPortfolioTitle() {
    var d = getPortfolio();
    return (d && d.name) ? String(d.name).trim() : 'Portfolio';
  }

  function buildPublishHtml(portfolioInnerHtml) {
    var title = getPortfolioTitle();
    return '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>' + escapeHtml(title) + '</title>\n  <link rel="preconnect" href="https://fonts.googleapis.com">\n  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">\n  <link rel="stylesheet" href="style.css">\n</head>\n<body class="no-custom-cursor">\n  <div class="page-preview">\n    <div class="page-preview-bg">\n      <div class="gradient-orb orb-1"></div>\n      <div class="gradient-orb orb-2"></div>\n    </div>\n    <div class="container page-preview-inner">\n      <div class="preview-portfolio glass-card" id="portfolioOutput">\n' + portfolioInnerHtml + '\n      </div>\n    </div>\n  </div>\n  <script src="script.js"><\/script>\n</body>\n</html>';
  }

  var SLUG_REGEX = /^[a-z0-9-]+$/;
  function slugify(str) {
    if (!str || typeof str !== 'string') return '';
    return str.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  }
  function validateSlug(slug) {
    var s = (slug || '').trim().toLowerCase();
    return s && SLUG_REGEX.test(s);
  }

  function openPublishModal() {
    saveEdits();
    var slugInput = document.getElementById('publishSlug');
    if (slugInput && !slugInput.value.trim()) {
      var d = getPortfolio();
      var name = (d && d.name) ? String(d.name).trim() : '';
      if (name) slugInput.value = slugify(name);
    }
    var previewSpan = document.getElementById('publishSlugPreview');
    if (previewSpan && slugInput) previewSpan.textContent = slugInput.value.trim() || 'slug';
    var overlay = document.getElementById('publishModalOverlay');
    var form = document.getElementById('publishForm');
    var result = document.getElementById('publishResult');
    var errEl = document.getElementById('publishError');
    if (overlay) overlay.setAttribute('aria-hidden', 'false');
    if (form) form.hidden = false;
    if (result) { result.hidden = true; }
    if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
  }

  function closePublishModal() {
    var overlay = document.getElementById('publishModalOverlay');
    if (overlay) overlay.setAttribute('aria-hidden', 'true');
  }

  function showPublishError(msg) {
    var errEl = document.getElementById('publishError');
    if (errEl) {
      errEl.textContent = msg || 'Publish failed.';
      errEl.hidden = false;
    }
  }

  function doPublish() {
    openPublishModal();
  }

  function handlePublishSubmit(e) {
    e.preventDefault();
    saveEdits();
    var slugInput = document.getElementById('publishSlug');
    var form = document.getElementById('publishForm');
    var result = document.getElementById('publishResult');
    var urlOut = document.getElementById('publishUrlOut');
    var openLink = document.getElementById('publishOpenLink');
    var errEl = document.getElementById('publishError');

    var slug = (slugInput && slugInput.value) ? slugInput.value.trim().toLowerCase() : '';
    if (!validateSlug(slug)) {
      showPublishError('Please enter a valid portfolio URL slug (only letters, numbers, and hyphens).');
      return;
    }

    errEl.hidden = true;
    var submitBtn = document.getElementById('publishSubmit');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving…';
    }

    var portfolioData = getPortfolio();
    if (!portfolioData) {
      showPublishError('No portfolio data. Go back to the builder and generate your portfolio first.');
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Publish'; }
      return;
    }
    if (!portfolioData.templateId) {
      var selTpl = getSelectedTemplate();
      if (selTpl && selTpl.id) {
        portfolioData.templateId = selTpl.id;
        portfolioData.templateName = selTpl.name || selTpl.id;
      } else {
        portfolioData.templateId = 'modern';
        portfolioData.templateName = 'Modern SaaS';
      }
    }

    fetch('/api/save-portfolio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ portfolioSlug: slug, portfolioData: portfolioData })
    })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok) throw new Error((data && data.error) ? data.error : 'Failed to save portfolio');
          return data;
        });
      })
      .then(function () {
        var baseUrl = window.location.origin;
        var localUrl = baseUrl + '/p/' + slug;
        if (urlOut) urlOut.value = localUrl;
        if (openLink) {
          openLink.href = localUrl;
          openLink.textContent = 'Open in new tab';
        }
        if (form) form.hidden = true;
        if (result) result.hidden = false;
      })
      .catch(function (err) {
        showPublishError(err.message || 'Publish failed.');
      })
      .finally(function () {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Publish';
        }
      });
  }

  function copyPublishUrl() {
    var urlOut = document.getElementById('publishUrlOut');
    if (!urlOut || !urlOut.value) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(urlOut.value);
        var btn = document.getElementById('publishCopyUrl');
        if (btn) { btn.textContent = 'Copied!'; setTimeout(function () { btn.textContent = 'Copy URL'; }, 2000); }
      }
    } catch (e) {}
  }

  var btnPublish = document.getElementById('btnPublish');
  var btnPublishMobile = document.getElementById('btnPublishMobile');
  if (btnPublish) btnPublish.addEventListener('click', doPublish);
  if (btnPublishMobile) btnPublishMobile.addEventListener('click', doPublish);

  var overlay = document.getElementById('publishModalOverlay');
  if (overlay) {
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closePublishModal();
    });
  }
  var cancelBtn = document.getElementById('publishCancel');
  if (cancelBtn) cancelBtn.addEventListener('click', closePublishModal);
  var slugInput = document.getElementById('publishSlug');
  var slugPreview = document.getElementById('publishSlugPreview');
  if (slugInput && slugPreview) {
    slugInput.addEventListener('input', function () {
      slugPreview.textContent = slugify(slugInput.value) || 'slug';
    });
  }
  var form = document.getElementById('publishForm');
  if (form) form.addEventListener('submit', handlePublishSubmit);
  var copyBtn = document.getElementById('publishCopyUrl');
  if (copyBtn) copyBtn.addEventListener('click', copyPublishUrl);
  var closeResultBtn = document.getElementById('publishCloseResult');
  if (closeResultBtn) closeResultBtn.addEventListener('click', function () {
    closePublishModal();
    var res = document.getElementById('publishResult');
    var f = document.getElementById('publishForm');
    if (res) res.hidden = true;
    if (f) f.hidden = false;
  });
})();
