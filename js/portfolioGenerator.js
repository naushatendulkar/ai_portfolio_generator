/**
 * Portfolio generator: enhance form data, structure sections, apply template, save to localStorage.
 */
(function (window) {
  'use strict';

  var STORAGE_KEY = 'generatedPortfolio';

  function capitalize(str) {
    if (!str || !str.length) return str;
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }

  function enhanceSentence(str) {
    if (!str || !str.trim()) return str;
    str = str.trim();
    if (str.charAt(str.length - 1) !== '.' && str.length > 1) str += '.';
    return capitalize(str);
  }

  function parseSkills(raw) {
    if (!raw || !raw.trim()) return [];
    return raw.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function enhanceSkills(skills) {
    return skills.map(function (s) {
      return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
    });
  }

  function enhanceProject(p) {
    return {
      title: enhanceSentence(p.title) || p.title,
      description: enhanceSentence(p.description) || p.description
    };
  }

  /**
   * Builds the portfolio object and optionally merges in AI-generated content.
   * @param {Object} formData - Form data from builder
   * @param {Object} template - Selected template { id, name }
   * @param {Object|null} aiResult - Optional AI result: { headline, professionalSummary, improvedProjectDescriptions, skillsExplanation }
   */
  function generate(formData, template, aiResult) {
    if (!template || !template.id) return null;

    var skills = parseSkills(formData.skills);
    var enhancedSkills = enhanceSkills(skills);
    var projects = (formData.projects || []).map(enhanceProject);

    // Use AI-enhanced content when available
    if (aiResult && typeof aiResult === 'object' && aiResult.improvedProjectDescriptions && aiResult.improvedProjectDescriptions.length) {
      projects = aiResult.improvedProjectDescriptions.map(function (p) {
        return { title: (p.title || '').trim(), description: (p.description || '').trim() };
      });
    }

    var portfolio = {
      templateId: template.id,
      templateName: template.name || template.id,
      name: enhanceSentence(formData.fullName) || formData.fullName,
      role: (aiResult && aiResult.headline) ? aiResult.headline.trim() : ((formData.role || '').trim() || 'Developer'),
      bio: (aiResult && aiResult.professionalSummary) ? aiResult.professionalSummary.trim() : (enhanceSentence(formData.bio) || formData.bio),
      skills: enhancedSkills,
      projects: projects,
      education: (formData.education || '').trim() || '',
      github: (formData.github || '').trim() || '',
      linkedin: (formData.linkedin || '').trim() || '',
      generatedAt: new Date().toISOString()
    };

    if (aiResult && aiResult.skillsExplanation) {
      portfolio.skillsExplanation = aiResult.skillsExplanation.trim();
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(portfolio));
      return portfolio;
    } catch (e) {
      console.error('Failed to save portfolio', e);
      return null;
    }
  }

  function getGenerated() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  window.PortfolioGenerator = {
    generate: generate,
    getGenerated: getGenerated
  };
})(window);
