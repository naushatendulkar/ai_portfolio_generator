/**
 * Template loader: renders portfolio HTML for a given template and data.
 * Used by preview page and can be reused for consistent layout.
 */
(function (window) {
  'use strict';

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderProjects(projects, editable) {
    if (!projects || !projects.length) return '';
    editable = editable !== false;
    return '<ul class="preview-projects">' + projects.map(function (p) {
      var title = editable
        ? '<strong class="editable" contenteditable="true" data-field="project-title">' + escapeHtml(p.title) + '</strong>'
        : '<strong>' + escapeHtml(p.title) + '</strong>';
      var desc = p.description
        ? (editable
          ? '<p class="editable" contenteditable="true" data-field="project-desc">' + escapeHtml(p.description) + '</p>'
          : '<p>' + escapeHtml(p.description) + '</p>')
        : '';
      return '<li class="preview-project">' + title + desc + '</li>';
    }).join('') + '</ul>';
  }

  function renderSkills(skills, editable) {
    if (!skills || !skills.length) return '';
    editable = editable !== false;
    return '<div class="preview-skills">' + skills.map(function (s) {
      var content = escapeHtml(s);
      if (editable) {
        return '<span class="preview-skill editable" contenteditable="true" data-field="skill">' + content + '</span>';
      }
      return '<span class="preview-skill">' + content + '</span>';
    }).join('') + '</div>';
  }

  /**
   * Build portfolio HTML for the given data and template.
   * @param {Object} data - Portfolio data (name, role, bio, skills, projects, etc.)
   * @param {Object} options - { editable: boolean } default true for preview
   * @returns {string} HTML string
   */
  function renderPortfolio(data, options) {
    options = options || {};
    var editable = options.editable !== false;
    var templateId = window.TemplateRegistry
      ? window.TemplateRegistry.normalizeTemplateId(data.templateId)
      : ((data.templateId || 'modern').toLowerCase());
    var name = escapeHtml(data.name);
    var role = escapeHtml(data.role);
    var bio = escapeHtml(data.bio);
    var education = escapeHtml(data.education);
    var skillsExplanation = escapeHtml(data.skillsExplanation || '');
    var github = (data.github || '').trim();
    var linkedin = (data.linkedin || '').trim();
    var projects = data.projects || [];
    var skills = data.skills || [];
    var skillsHtml = renderSkills(skills, editable);
    var projectsHtml = renderProjects(projects, editable);
    var linksHtml = '';
    if (github) linksHtml += '<a href="' + escapeHtml(github) + '" target="_blank" rel="noopener" class="preview-link">GitHub</a>';
    if (linkedin) linksHtml += '<a href="' + escapeHtml(linkedin) + '" target="_blank" rel="noopener" class="preview-link">LinkedIn</a>';

    var nameEl = editable
      ? '<h1 class="preview-name editable" contenteditable="true" data-field="name">' + name + '</h1>'
      : '<h1 class="preview-name">' + name + '</h1>';
    var roleEl = editable
      ? '<p class="preview-role editable" contenteditable="true" data-field="role">' + role + '</p>'
      : '<p class="preview-role">' + role + '</p>';
    var bioEl = editable
      ? '<p class="preview-bio editable" contenteditable="true" data-field="bio">' + bio + '</p>'
      : '<p class="preview-bio">' + bio + '</p>';
    var eduEl = education
      ? (editable
        ? '<p class="editable" contenteditable="true" data-field="education">' + education + '</p>'
        : '<p>' + education + '</p>')
      : '';
    var skillsExpEl = skillsExplanation
      ? (editable
        ? '<p class="preview-skills-explanation editable" contenteditable="true" data-field="skillsExplanation">' + skillsExplanation + '</p>'
        : '<p class="preview-skills-explanation">' + skillsExplanation + '</p>')
      : '';

    return '<div class="template-wrapper template-' + templateId + '">' +
      '<div class="preview-hero preview-hero-' + templateId + '">' +
      nameEl + roleEl +
      '</div>' +
      '<div class="preview-body">' +
      '<section class="preview-section">' +
      '<h2 class="preview-section-title">About</h2>' + bioEl +
      '</section>' +
      (skills.length ? '<section class="preview-section"><h2 class="preview-section-title">Skills</h2>' + skillsHtml + '</section>' : '') +
      (skillsExplanation ? '<section class="preview-section"><h2 class="preview-section-title">Skills in depth</h2>' + skillsExpEl + '</section>' : '') +
      (projects.length ? '<section class="preview-section"><h2 class="preview-section-title">Projects</h2>' + projectsHtml + '</section>' : '') +
      (education ? '<section class="preview-section"><h2 class="preview-section-title">Education</h2>' + eduEl + '</section>' : '') +
      '<section class="preview-section preview-links">' +
      '<h2 class="preview-section-title">Connect</h2>' +
      '<div class="preview-links-inner">' + linksHtml + '</div>' +
      '</section>' +
      '</div>' +
      '</div>';
  }

  window.TemplateLoader = {
    escapeHtml: escapeHtml,
    renderProjects: renderProjects,
    renderSkills: renderSkills,
    renderPortfolio: renderPortfolio
  };
})(window);
