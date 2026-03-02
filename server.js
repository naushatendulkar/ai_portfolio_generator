/**
 * Backend server: serves the static site and proxies Google Gemini for portfolio generation.
 * Run: npm install && npm start
 * Open: http://localhost:3000
 */
require('dotenv').config();
var express = require('express');
var fs = require('fs');
var path = require('path');
var https = require('https');

var DATA_DIR = path.join(__dirname, 'data', 'portfolios');
var SLUG_REGEX = /^[a-z0-9-]+$/;

var app = express();
var PORT = process.env.PORT || 3000;

// Google Gemini API key (get one at https://aistudio.google.com/apikey)
var GEMINI_API_KEY = process.env.GEMINI_API_KEY ? String(process.env.GEMINI_API_KEY).trim() : '';

// Serve static files (HTML, CSS, JS) from current directory
app.use(express.static(path.join(__dirname)));
app.use(express.json({ limit: '2mb' }));

/**
 * Build the same prompt the frontend used, so the model returns structured JSON.
 */
function buildPrompt(data) {
  var projects = data.projects || [];
  var projectsText = projects.map(function (p, i) {
    return (i + 1) + '. ' + (p.title || '') + ': ' + (p.description || '');
  }).join('\n');
  var skillsText = Array.isArray(data.skills) ? data.skills.join(', ') : (data.skills || '');

  return 'You are a professional portfolio writer. Given the following user information, respond with ONLY a valid JSON object (no markdown, no code block). Use this exact structure:\n' +
    '{"headline":"One short professional headline","professionalSummary":"2-3 sentences about the person","improvedProjectDescriptions":[{"title":"Project title","description":"1-2 sentence improved description"}],"skillsExplanation":"2-3 sentences explaining their skills and strengths"}\n\n' +
    'User info:\n' +
    '- Name: ' + (data.fullName || '') + '\n' +
    '- Role/Title: ' + (data.role || '') + '\n' +
    '- Bio: ' + (data.bio || '') + '\n' +
    '- Skills: ' + skillsText + '\n' +
    '- Education: ' + (data.education || '') + '\n' +
    '- Projects:\n' + (projectsText || 'None') + '\n\n' +
    'Rules: Keep headline under 80 chars. professionalSummary and skillsExplanation should be professional and personalized. For improvedProjectDescriptions, return one object per project in the same order, with improved titles and descriptions. Output only the JSON object.';
}

/**
 * Parse AI response; strip markdown/code block and extract JSON.
 */
function parseAIResponse(content) {
  if (!content || typeof content !== 'string') return null;
  var text = content.trim();
  if (!text) return null;
  // Remove markdown code block
  if (text.indexOf('```') === 0) {
    text = text.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?\s*```$/, '').trim();
  }
  // Try to extract JSON object if there's extra text (e.g. "Here is the JSON: {...}")
  var first = text.indexOf('{');
  var last = text.lastIndexOf('}');
  if (first !== -1 && last !== -1 && last > first) {
    text = text.slice(first, last + 1);
  }
  try {
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}

/**
 * Call Google Gemini API and return parsed result.
 * Docs: https://ai.google.dev/api/rest/v1/models/generateContent
 */
function callGemini(prompt, callback) {
  var body = JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 1500,
      topP: 0.95
    }
  });

  var pathWithKey = '/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(GEMINI_API_KEY);
  var options = {
    hostname: 'generativelanguage.googleapis.com',
    path: pathWithKey,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body)
    }
  };

  var req = https.request(options, function (res) {
    var chunks = [];
    res.on('data', function (chunk) { chunks.push(chunk); });
    res.on('end', function () {
      var data = Buffer.concat(chunks).toString();
      try {
        var json = JSON.parse(data);
        if (res.statusCode < 200 || res.statusCode >= 300) {
          var errMsg = (json.error && (json.error.message || json.error.status)) ? (json.error.message || json.error.status) : ('Gemini returned ' + res.statusCode);
          console.error('Gemini API error:', res.statusCode, errMsg);
          callback(new Error(String(errMsg)), null);
          return;
        }
        var candidate = json.candidates && json.candidates[0];
        var content = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0] && candidate.content.parts[0].text;
        var result = parseAIResponse(content);
        if (!result && content) {
          console.error('Could not parse Gemini response. Raw content:', content.slice(0, 500));
        }
        callback(null, result);
      } catch (e) {
        console.error('Server error parsing Gemini response:', e.message);
        callback(e, null);
      }
    });
  });

  req.on('error', function (err) {
    callback(err, null);
  });
  req.write(body);
  req.end();
}

// POST /api/generate-portfolio — body: form data from builder; returns AI result JSON
app.post('/api/generate-portfolio', function (req, res) {
  if (!GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY not set. Add it to .env (get key at https://aistudio.google.com/apikey)' });
    return;
  }

  var data = req.body;
  if (!data) {
    res.status(400).json({ error: 'Missing body' });
    return;
  }

  var prompt = buildPrompt(data);
  callGemini(prompt, function (err, result) {
    if (err) {
      console.error('Gemini error:', err.message || err);
      var msg = (err && err.message) ? String(err.message) : 'AI request failed';
      res.status(500).json({ error: msg });
      return;
    }
    if (!result) {
      res.status(502).json({ error: 'Invalid AI response. The model may have returned non-JSON. Check server console for details.' });
      return;
    }
    res.json(result);
  });
});

// --- Save portfolio to CSV (and JSON) for local hosting ---
function escapeCsvCell(val) {
  if (val == null) return '';
  var s = String(val);
  if (s.indexOf('"') !== -1) s = s.replace(/"/g, '""');
  if (s.indexOf(',') !== -1 || s.indexOf('\n') !== -1 || s.indexOf('"') !== -1) return '"' + s + '"';
  return s;
}

function portfolioToCsvRow(data) {
  var skillsStr = Array.isArray(data.skills) ? (data.skills || []).join('|') : (data.skills || '');
  var projectsStr = '';
  try {
    projectsStr = JSON.stringify(data.projects || []);
  } catch (e) {
    projectsStr = '[]';
  }
  return [
    escapeCsvCell(data.name),
    escapeCsvCell(data.role),
    escapeCsvCell(data.bio),
    escapeCsvCell(skillsStr),
    escapeCsvCell(data.education),
    escapeCsvCell(data.github),
    escapeCsvCell(data.linkedin),
    escapeCsvCell(data.templateId),
    escapeCsvCell(data.skillsExplanation),
    escapeCsvCell(projectsStr),
    escapeCsvCell(data.generatedAt)
  ].join(',');
}

app.post('/api/save-portfolio', function (req, res) {
  var slug = (req.body && req.body.portfolioSlug) ? String(req.body.portfolioSlug).trim().toLowerCase() : '';
  var portfolioData = req.body && req.body.portfolioData;

  if (!slug || !SLUG_REGEX.test(slug)) {
    res.status(400).json({ error: 'Invalid or missing portfolio URL slug. Use only letters, numbers, and hyphens (e.g. john-doe).' });
    return;
  }
  if (!portfolioData || typeof portfolioData !== 'object') {
    res.status(400).json({ error: 'Missing or invalid portfolio data.' });
    return;
  }

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch (e) {
    console.error('Failed to create data directory:', e.message);
    res.status(500).json({ error: 'Failed to save portfolio. Please try again.' });
    return;
  }

  var csvHeader = 'name,role,bio,skills,education,github,linkedin,templateId,skillsExplanation,projects,generatedAt';
  var csvRow = portfolioToCsvRow(portfolioData);
  var csvContent = csvHeader + '\n' + csvRow + '\n';

  var csvPath = path.join(DATA_DIR, slug + '.csv');
  var jsonPath = path.join(DATA_DIR, slug + '.json');

  try {
    fs.writeFileSync(csvPath, csvContent, 'utf8');
    fs.writeFileSync(jsonPath, JSON.stringify(portfolioData), 'utf8');
  } catch (e) {
    console.error('Failed to write portfolio file:', e.message);
    res.status(500).json({ error: 'Failed to save portfolio. Please try again.' });
    return;
  }

  res.json({ ok: true, slug: slug });
});

// --- Dynamic portfolio page: GET /p/:username ---
var LEGACY_TEMPLATE_IDS = {
  'modern-developer': 'modern', 'startup-style': 'modern', 'startup': 'modern',
  'glass': 'glassmorphism', 'futuristic': 'glassmorphism',
  'minimal-student': 'minimal', 'dark-tech': 'developer', 'creative-designer': 'creative'
};

var VALID_TEMPLATE_IDS = ['modern', 'minimal', 'developer', 'creative', 'glassmorphism'];

function normalizeTemplateId(id) {
  var key = (id || '').toLowerCase().trim();
  return LEGACY_TEMPLATE_IDS[key] || (key && VALID_TEMPLATE_IDS.indexOf(key) !== -1 ? key : 'modern');
}

var TEMPLATE_CRITICAL_CSS = {
  modern: '.preview-portfolio.glass-card:has(.template-modern){border:2px solid #06b6d4;box-shadow:0 8px 32px rgba(6,182,212,0.15)}.preview-hero-modern{background:linear-gradient(135deg,#0e7490 0%,#06b6d4 40%,#22d3ee 100%)}.template-modern .preview-section-title{color:#06b6d4}',
  minimal: '.preview-portfolio.glass-card:has(.template-minimal){border:2px solid #94a3b8;box-shadow:0 8px 32px rgba(148,163,184,0.12)}.preview-hero-minimal{background:linear-gradient(135deg,#334155 0%,#64748b 100%)}.template-minimal .preview-section-title{color:#94a3b8}.template-minimal{font-family:Inter,sans-serif}',
  developer: '.preview-portfolio.glass-card:has(.template-developer){border:2px solid #38bdf8;box-shadow:0 8px 32px rgba(56,189,248,0.15)}.preview-hero-developer{background:linear-gradient(135deg,#0f172a 0%,#1e293b 60%,#334155 100%)}.template-developer .preview-section-title{color:#38bdf8}.template-developer .preview-name,.template-developer .preview-section-title{font-family:JetBrains Mono,monospace}.template-developer .preview-body{border-left:3px solid #38bdf8;margin-left:.5rem;padding-left:1.5rem}',
  creative: '.preview-portfolio.glass-card:has(.template-creative){border:2px solid #a78bfa;box-shadow:0 8px 32px rgba(167,139,250,0.2);border-radius:1.25rem}.preview-hero-creative{background:linear-gradient(135deg,#6d28d9 0%,#a78bfa 50%,#c4b5fd 100%)}.template-creative .preview-section-title{color:#a78bfa}.template-creative{font-family:Poppins,sans-serif}',
  glassmorphism: '.preview-portfolio.glass-card:has(.template-glassmorphism){border:1px solid rgba(255,255,255,.25);box-shadow:0 8px 32px rgba(0,0,0,.25);background:rgba(255,255,255,.06);backdrop-filter:blur(12px)}.preview-hero-glassmorphism{background:linear-gradient(135deg,rgba(15,23,42,.9) 0%,rgba(30,41,59,.85) 50%,rgba(51,65,85,.8) 100%);backdrop-filter:blur(8px);border-bottom:1px solid rgba(255,255,255,.12)}.template-glassmorphism .preview-section-title{color:#e2e8f0}.template-glassmorphism .preview-name,.template-glassmorphism .preview-section-title{font-family:Orbitron,sans-serif;letter-spacing:.05em}.template-glassmorphism .preview-body{background:rgba(255,255,255,.03);padding:2rem 2rem}'
};

function getCriticalTemplateCss(templateId) {
  return TEMPLATE_CRITICAL_CSS[templateId] || TEMPLATE_CRITICAL_CSS.modern;
}

function escapeHtml(str) {
  if (!str) return '';
  var div = { textContent: str };
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderPortfolioPage(data) {
  var templateId = normalizeTemplateId(data.templateId || 'modern');
  var name = escapeHtml(data.name);
  var role = escapeHtml(data.role);
  var bio = escapeHtml(data.bio);
  var education = escapeHtml(data.education);
  var skillsExplanation = escapeHtml(data.skillsExplanation || '');
  var github = (data.github || '').trim();
  var linkedin = (data.linkedin || '').trim();
  var projects = data.projects || [];
  var skills = data.skills || [];
  var skillsHtml = skills.length
    ? '<div class="preview-skills">' + skills.map(function (s) {
      return '<span class="preview-skill">' + escapeHtml(s) + '</span>';
    }).join('') + '</div>'
    : '';
  var projectsHtml = projects.length
    ? '<ul class="preview-projects">' + projects.map(function (p) {
      return '<li class="preview-project"><strong>' + escapeHtml(p.title) + '</strong>' +
        (p.description ? '<p>' + escapeHtml(p.description) + '</p>' : '') + '</li>';
    }).join('') + '</ul>'
    : '';
  var title = (data.name || 'Portfolio').trim();
  var linksHtml = '';
  if (github) linksHtml += '<a href="' + escapeHtml(github) + '" target="_blank" rel="noopener" class="preview-link">GitHub</a>';
  if (linkedin) linksHtml += '<a href="' + escapeHtml(linkedin) + '" target="_blank" rel="noopener" class="preview-link">LinkedIn</a>';

  var portfolioInner = '<div class="template-wrapper template-' + templateId + '">' +
    '<div class="preview-hero preview-hero-' + templateId + '">' +
    '<h1 class="preview-name">' + name + '</h1>' +
    '<p class="preview-role">' + role + '</p>' +
    '</div>' +
    '<div class="preview-body">' +
    '<section class="preview-section"><h2 class="preview-section-title">About</h2><p class="preview-bio">' + bio + '</p></section>' +
    (skills.length ? '<section class="preview-section"><h2 class="preview-section-title">Skills</h2>' + skillsHtml + '</section>' : '') +
    (skillsExplanation ? '<section class="preview-section"><h2 class="preview-section-title">Skills in depth</h2><p class="preview-skills-explanation">' + skillsExplanation + '</p></section>' : '') +
    (projects.length ? '<section class="preview-section"><h2 class="preview-section-title">Projects</h2>' + projectsHtml + '</section>' : '') +
    (education ? '<section class="preview-section"><h2 class="preview-section-title">Education</h2><p>' + education + '</p></section>' : '') +
    '<section class="preview-section preview-links"><h2 class="preview-section-title">Connect</h2><div class="preview-links-inner">' + linksHtml + '</div></section>' +
    '</div></div>';

  var criticalCss = getCriticalTemplateCss(templateId);
  return '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>' + escapeHtml(title) + '</title>\n  <link rel="preconnect" href="https://fonts.googleapis.com">\n  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Orbitron:wght@400;500;600;700&family=Outfit:wght@300;400;500;600;700&family=Poppins:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">\n  <link rel="stylesheet" href="/css/style.css">\n  <link rel="stylesheet" href="/templates/themes.css">\n  <style>' + criticalCss + '</style>\n</head>\n<body>\n  <div class="cursor" id="cursor"></div>\n  <div class="cursor-dot" id="cursorDot"></div>\n  <div class="page-preview">\n    <div class="page-preview-bg">\n      <div class="gradient-orb orb-1"></div>\n      <div class="gradient-orb orb-2"></div>\n    </div>\n    <div class="container page-preview-inner">\n      <div class="preview-portfolio glass-card">\n' + portfolioInner + '\n      </div>\n    </div>\n  </div>\n  <script src="/js/app.js"><\/script>\n</body>\n</html>';
}

var RESERVED_PATHS = [
  'api', 'css', 'js', 'templates', 'data', 'p',
  'index.html', 'builder.html', 'preview.html', 'login.html', 'templates.html',
  'signup.html', 'auth.html', 'favicon.ico', 'env'
];

function loadPortfolioByUsername(username) {
  if (!username || !SLUG_REGEX.test(username)) return null;
  var jsonPath = path.join(DATA_DIR, username + '.json');
  var csvPath = path.join(DATA_DIR, username + '.csv');
  var data = null;
  if (fs.existsSync(jsonPath)) {
    try {
      data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    } catch (e) {
      console.error('Failed to read portfolio JSON:', e.message);
    }
  }
  if (!data && fs.existsSync(csvPath)) {
    try {
      var raw = fs.readFileSync(csvPath, 'utf8');
      var lines = raw.split(/\r?\n/).filter(Boolean);
      if (lines.length >= 2) {
        var vals = lines[1].split(','); /* naive: JSON is source of truth; CSV fallback may misparse if fields contain commas */
        data = {
          name: vals[0],
          role: vals[1],
          bio: vals[2],
          skills: (vals[3] || '').split('|').filter(Boolean),
          education: vals[4],
          github: vals[5],
          linkedin: vals[6],
          templateId: vals[7],
          skillsExplanation: vals[8],
          projects: (function () {
            try { return JSON.parse(vals[9] || '[]'); } catch (e) { return []; }
          }()),
          generatedAt: vals[10]
        };
      }
    } catch (e) {
      console.error('Failed to read portfolio CSV:', e.message);
    }
  }
  return data;
}

function notFoundHtml() {
  return '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Not found</title></head><body><h1>Portfolio not found</h1><p><a href="/">Back to home</a></p></body></html>';
}

app.get('/p/:username', function (req, res) {
  var username = (req.params.username || '').trim().toLowerCase();
  var data = loadPortfolioByUsername(username);
  if (!data) {
    res.status(404).send(notFoundHtml());
    return;
  }
  res.type('html').send(renderPortfolioPage(data));
});

app.get('/:username', function (req, res, next) {
  var username = (req.params.username || '').trim().toLowerCase();
  if (RESERVED_PATHS.indexOf(username) !== -1) {
    return next();
  }
  if (!SLUG_REGEX.test(username)) {
    return next();
  }
  var data = loadPortfolioByUsername(username);
  if (!data) {
    res.status(404).send(notFoundHtml());
    return;
  }
  res.type('html').send(renderPortfolioPage(data));
});

// --- Publish Portfolio to GitHub Pages (uses https for Node 16+ compatibility) ---
var GITHUB_API_HOST = 'api.github.com';
var GITHUB_HEADERS = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'Portfolio-Publisher-App'
};

function getAuthHeaders(token) {
  var h = Object.assign({}, GITHUB_HEADERS);
  if (token) {
    var t = String(token).trim();
    // "token" prefix works for both classic (ghp_) and fine-grained (github_pat_) PATs
    h.Authorization = 'token ' + t;
  }
  return h;
}

/**
 * Build a user-friendly error message for GitHub API 401/403.
 * Logs full GitHub response to console for debugging.
 */
function githubErrorMessage(status, data) {
  var apiMsg = (data && data.message) ? data.message : '';
  if (status === 401) {
    return (apiMsg || 'Unauthorized') + '. Check that your Personal Access Token is correct and not expired.';
  }
  if (status === 403) {
    var hint = ' Use a Classic PAT with "repo" scope, or a Fine-grained PAT with Contents + Pages (Read and Write). Username = token owner; repo must exist. Org repo? Authorize the token for the org or use a token that has access.';
    if (data && data.message && data.message.toLowerCase().indexOf('rate') !== -1) {
      hint = ' Rate limited. Try again in a few minutes.';
    }
    return (apiMsg || 'Forbidden') + '.' + hint;
  }
  return apiMsg || ('GitHub API ' + status);
}

/**
 * Make an HTTPS request to GitHub API. callback(err, data, statusCode).
 */
function githubRequest(method, path, token, body, callback) {
  var headers = getAuthHeaders(token);
  if (body) {
    headers['Content-Type'] = 'application/json';
    headers['Content-Length'] = Buffer.byteLength(body, 'utf8');
  }
  var opts = {
    hostname: GITHUB_API_HOST,
    path: path,
    method: method,
    headers: headers
  };
  var req = https.request(opts, function (res) {
    var chunks = [];
    res.on('data', function (chunk) { chunks.push(chunk); });
    res.on('end', function () {
      var raw = Buffer.concat(chunks).toString('utf8');
      var data = null;
      try {
        if (raw) data = JSON.parse(raw);
      } catch (e) {}
      if (res.statusCode === 403) {
        console.error('GitHub API 403 response:', raw ? raw.slice(0, 500) : '(empty body)');
        if (data) console.error('GitHub API 403 parsed:', JSON.stringify(data));
      }
      callback(null, data, res.statusCode);
    });
  });
  req.on('error', function (err) {
    callback(err, null, null);
  });
  if (body) req.write(body, 'utf8');
  req.end();
}

/**
 * Get existing file SHA for a path on the given branch (for updates).
 */
function getFileSha(owner, repo, path, branch, token, callback) {
  var pathStr = '/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/contents/' + encodeURIComponent(path) + '?ref=' + encodeURIComponent(branch);
  githubRequest('GET', pathStr, token, null, function (err, data, status) {
    if (err) {
      callback(err, null);
      return;
    }
    if (status === 404) {
      callback(null, null);
      return;
    }
    if (status < 200 || status >= 300) {
      callback(new Error(githubErrorMessage(status, data)), null);
      return;
    }
    callback(null, data && data.sha ? data.sha : null);
  });
}

/**
 * Create or update a single file in the repo.
 */
function putFile(owner, repo, path, content, message, branch, token, sha, callback) {
  var body = {
    message: message,
    content: Buffer.from(content, 'utf8').toString('base64'),
    branch: branch,
    committer: { name: 'Portfolio Publisher', email: 'noreply@portfolio.local' }
  };
  if (sha) body.sha = sha;

  var pathStr = '/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/contents/' + encodeURIComponent(path);
  githubRequest('PUT', pathStr, token, JSON.stringify(body), function (err, data, status) {
    if (err) {
      callback(err);
      return;
    }
    if (status < 200 || status >= 300) {
      callback(new Error(githubErrorMessage(status, data)));
      return;
    }
    callback(null);
  });
}

/**
 * Enable GitHub Pages for the repo from the given branch (no-op if already enabled).
 */
function enablePages(owner, repo, branch, token, callback) {
  var pathStr = '/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo) + '/pages';
  githubRequest('GET', pathStr, token, null, function (err, data, status) {
    if (err) {
      callback(err);
      return;
    }
    if (status === 200) {
      callback(null);
      return;
    }
    if (status === 404) {
      var postBody = JSON.stringify({ source: { branch: branch, path: '/' } });
      githubRequest('POST', pathStr, token, postBody, function (err2, data2, status2) {
        if (err2) {
          callback(err2);
          return;
        }
        if (status2 === 201 || status2 === 204) {
          callback(null);
          return;
        }
        callback(new Error(githubErrorMessage(status2, data2)));
      });
      return;
    }
    callback(new Error(githubErrorMessage(status, data)));
  });
}

// POST /api/publish-portfolio — body: html, css, js, githubUsername, repoName, branch?, token
app.post('/api/publish-portfolio', function (req, res) {
  function sendError(status, message) {
    try { res.status(status).json({ error: message }); } catch (e) {}
  }
  var body, html, css, js, githubUsername, repoName, branch, token, owner, commitMsg;
  try {
    body = req.body || {};
    html = body.html;
    css = body.css;
    js = body.js;
    githubUsername = (body.githubUsername || '').trim();
    repoName = (body.repoName || '').trim();
    branch = (body.branch || 'main').trim() || 'main';
    token = (body.token || body.pat || '').trim();

    if (!html || typeof html !== 'string') {
      sendError(400, 'Missing or invalid html');
      return;
    }
    if (!css || typeof css !== 'string') {
      sendError(400, 'Missing or invalid css');
      return;
    }
    if (typeof js !== 'string') {
      js = '';
    }
    if (!githubUsername) {
      sendError(400, 'Missing GitHub username');
      return;
    }
    if (!repoName) {
      sendError(400, 'Missing repository name');
      return;
    }
    if (!token) {
      sendError(400, 'Missing Personal Access Token (PAT)');
      return;
    }

    owner = githubUsername;
    commitMsg = 'Publish portfolio';
  } catch (err) {
    sendError(500, err.message || 'Server error');
    return;
  }

  function run() {
    getFileSha(owner, repoName, 'index.html', branch, token, function (err, shaHtml) {
      if (err) {
        res.status(502).json({ error: err.message || 'Invalid credentials or repo not found' });
        return;
      }
      putFile(owner, repoName, 'index.html', html, commitMsg, branch, token, shaHtml, function (err2) {
        if (err2) {
          res.status(502).json({ error: err2.message || 'Failed to upload index.html' });
          return;
        }
        getFileSha(owner, repoName, 'style.css', branch, token, function (err3, shaCss) {
          if (err3) {
            res.status(502).json({ error: err3.message || 'Failed to check style.css' });
            return;
          }
          putFile(owner, repoName, 'style.css', css, commitMsg, branch, token, shaCss, function (err4) {
            if (err4) {
              res.status(502).json({ error: err4.message || 'Failed to upload style.css' });
              return;
            }
            getFileSha(owner, repoName, 'script.js', branch, token, function (err5, shaJs) {
              if (err5) {
                res.status(502).json({ error: err5.message || 'Failed to check script.js' });
                return;
              }
              putFile(owner, repoName, 'script.js', js, commitMsg, branch, token, shaJs, function (err6) {
                if (err6) {
                  res.status(502).json({ error: err6.message || 'Failed to upload script.js' });
                  return;
                }
                enablePages(owner, repoName, branch, token, function (err7) {
                  if (err7) {
                    res.status(502).json({ error: 'Files uploaded but could not enable GitHub Pages: ' + (err7.message || err7) });
                    return;
                  }
                  var url = 'https://' + owner + '.github.io/' + repoName + '/';
                  res.json({ url: url });
                });
              });
            });
          });
        });
      });
    });
  }

  run();
});

app.listen(PORT, function () {
  console.log('Server running at http://localhost:' + PORT);
  if (!GEMINI_API_KEY) {
    console.warn('Warning: GEMINI_API_KEY not set. Create a .env file with GEMINI_API_KEY=your-key (get at https://aistudio.google.com/apikey)');
  }
});
