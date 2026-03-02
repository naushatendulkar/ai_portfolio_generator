/**
 * Builder page: step-by-step form, progress, collect data, generate portfolio.
 * When opened from "Edit in builder" (preview), pre-fills form from existing generatedPortfolio.
 */
(function () {
  'use strict';

  var STORAGE_TEMPLATE = 'selectedTemplate';
  var STORAGE_PORTFOLIO = 'generatedPortfolio';
  var totalSteps = 6;
  var currentStep = 1;

  function getSelectedTemplate() {
    try {
      var raw = localStorage.getItem(STORAGE_TEMPLATE);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  var template = getSelectedTemplate();
  if (!template || !template.id) {
    window.location.href = 'templates.html';
    return;
  }

  var startFresh = false;
  try {
    var params = new URLSearchParams(window.location.search);
    if (params.get('new') === '1') startFresh = true;
  } catch (e) {}
  if (startFresh && window.history && window.history.replaceState) {
    window.history.replaceState({}, '', window.location.pathname);
  }

  var progressFill = document.getElementById('progressFill');
  var panels = document.querySelectorAll('.builder-panel');
  var steps = document.querySelectorAll('.builder-step');
  var btnPrev = document.getElementById('btnPrev');
  var btnNext = document.getElementById('btnNext');
  var btnGenerate = document.getElementById('btnGenerate');

  function updateProgress() {
    var pct = (currentStep / totalSteps) * 100;
    if (progressFill) progressFill.style.width = pct + '%';
    steps.forEach(function (s) {
      var n = parseInt(s.getAttribute('data-step'), 10);
      s.classList.toggle('active', n === currentStep);
      s.classList.toggle('done', n < currentStep);
    });
    panels.forEach(function (p) {
      var n = parseInt(p.getAttribute('data-step'), 10);
      p.classList.toggle('active', n === currentStep);
    });
    if (btnPrev) btnPrev.disabled = currentStep === 1;
    if (btnNext) {
      btnNext.style.display = currentStep === totalSteps ? 'none' : '';
    }
    if (btnGenerate) {
      btnGenerate.style.display = currentStep === totalSteps ? 'inline-flex' : 'none';
    }
  }

  function goNext() {
    if (currentStep < totalSteps) {
      currentStep++;
      updateProgress();
    }
  }

  function goPrev() {
    if (currentStep > 1) {
      currentStep--;
      updateProgress();
    }
  }

  /**
   * If user came from "Edit in builder", load existing portfolio into form and go to last step.
   */
  function loadExistingPortfolio() {
    try {
      var raw = localStorage.getItem(STORAGE_PORTFOLIO);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;

      function setVal(id, value) {
        var el = document.getElementById(id);
        if (el && value != null) el.value = String(value);
      }

      setVal('fullName', data.name);
      setVal('role', data.role);
      setVal('bio', data.bio);
      setVal('skills', Array.isArray(data.skills) ? data.skills.join(', ') : (data.skills || ''));
      if (data.projects && data.projects.length) {
        setVal('projects', data.projects.map(function (p) {
          return (p.title || '') + ' – ' + (p.description || '');
        }).join('\n'));
      }
      setVal('education', data.education);
      setVal('github', data.github);
      setVal('linkedin', data.linkedin);

      if (data.templateId) {
        try {
          localStorage.setItem(STORAGE_TEMPLATE, JSON.stringify({
            id: data.templateId,
            name: data.templateName || data.templateId
          }));
        } catch (e) {}
      }

      currentStep = totalSteps;
      updateProgress();
    } catch (e) {}
  }

  function getFormData() {
    function val(id) {
      var el = document.getElementById(id);
      return el ? (el.value || '').trim() : '';
    }
    var projectsText = val('projects') || '';
    var projectLines = projectsText.split('\n').filter(function (line) { return line.trim(); });
    var projects = projectLines.map(function (line) {
      var sep = line.indexOf(' – ') >= 0 ? ' – ' : (line.indexOf(' - ') >= 0 ? ' - ' : '|');
      var i = line.indexOf(sep);
      var title = i >= 0 ? line.slice(0, i).trim() : line.trim();
      var description = i >= 0 ? line.slice(i + sep.length).trim() : '';
      return { title: title, description: description };
    });
    return {
      fullName: val('fullName'),
      role: val('role'),
      bio: val('bio'),
      skills: val('skills'),
      projects: projects,
      education: val('education'),
      github: val('github'),
      linkedin: val('linkedin')
    };
  }

  /**
   * Called when user clicks "Generate My Portfolio".
   * 1. Collect form data
   * 2. Call AI to generate enhanced content (show "AI is generating your portfolio...")
   * 3. Merge AI result with template and save to localStorage as generatedPortfolio
   * 4. Redirect to preview.html
   * If AI fails, we fall back to non-AI generation so the flow still works.
   */
  function handleGenerate() {
    var data = getFormData();
    if (!data.fullName) {
      if (window.Auth && window.Auth.showError) {
        var card = document.querySelector('.builder-card');
        window.Auth.showError(card, 'Please enter your name.');
      }
      return;
    }

    // Show loading state: button shows "AI is generating your portfolio..."
    if (btnGenerate) {
      btnGenerate.setAttribute('data-loading', 'true');
      btnGenerate.disabled = true;
    }

    var aiWasAttempted = false;
    var messageEl = document.getElementById('builderAIMessage');

    var onDone = function (aiResult, error) {
      var generated = window.PortfolioGenerator && window.PortfolioGenerator.generate(data, template, aiResult);
      if (btnGenerate) {
        btnGenerate.removeAttribute('data-loading');
        btnGenerate.disabled = false;
      }
      if (!generated) return;

      // If we tried AI and it failed or timed out, show a message so the user knows
      if (aiWasAttempted && !aiResult && messageEl) {
        var msg = 'AI couldn\'t be reached. Your portfolio was generated with your original text.';
        if (error && error.message === 'timeout') {
          msg = 'AI is taking too long, using your text instead.';
        } else if (error && error.message) {
          if (error.message.indexOf('Failed to fetch') !== -1 || error.message.indexOf('NetworkError') !== -1) {
            msg = 'Server not reachable. Run "npm start" in the project folder and open http://localhost:3000';
          } else {
            msg = error.message + ' (portfolio was still generated with your text.)';
          }
        }
        messageEl.textContent = msg;
        messageEl.classList.add('builder-ai-message--fallback');
        messageEl.hidden = false;
        window.setTimeout(function () {
          window.location.href = 'preview.html';
        }, 2500);
      } else {
        window.location.href = 'preview.html';
      }
    };

    // Try AI first if available
    if (window.AI && typeof window.AI.generatePortfolioWithAI === 'function') {
      aiWasAttempted = true;
      window.AI.generatePortfolioWithAI(data).then(function (aiResult) {
        onDone(aiResult);
      }).catch(function (err) {
        onDone(null, err);
      });
    } else {
      onDone(null);
    }
  }

  if (btnPrev) btnPrev.addEventListener('click', goPrev);
  if (btnNext) btnNext.addEventListener('click', goNext);
  if (btnGenerate) btnGenerate.addEventListener('click', handleGenerate);

  updateProgress();
  if (!startFresh) loadExistingPortfolio();
})();
