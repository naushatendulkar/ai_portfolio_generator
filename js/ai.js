/**
 * AI integration: calls our backend to generate portfolio content (OpenAI is called server-side).
 * The backend runs at the same origin (e.g. http://localhost:3000) and uses OPENAI_API_KEY from .env.
 */
(function (window) {
  'use strict';

  // Call our server; same origin when you run npm start and open http://localhost:3000
  var API_URL = '/api/generate-portfolio';

  // Stop waiting after this many ms; then fall back to non-AI portfolio
  var API_TIMEOUT_MS = 45000;

  /**
   * Sends form data to the backend. Backend calls OpenAI and returns the same JSON shape.
   * @param {Object} data - Form data from the builder (fullName, role, bio, skills, projects, education, etc.)
   * @returns {Promise<Object|null>} Resolves with AI result, or rejects on timeout/network error
   */
  function generatePortfolioWithAI(data) {
    var apiPromise = fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    })
      .then(function (response) {
        if (!response.ok) {
          return response.json().then(function (err) {
            throw new Error(err.error || 'API request failed');
          }).catch(function () {
            throw new Error('API request failed: ' + response.status);
          });
        }
        return response.json();
      });

    var timeoutPromise = new Promise(function (_, reject) {
      setTimeout(function () {
        reject(new Error('timeout'));
      }, API_TIMEOUT_MS);
    });

    return Promise.race([apiPromise, timeoutPromise]).catch(function (err) {
      console.error('generatePortfolioWithAI error:', err);
      throw err;
    });
  }

  window.AI = {
    generatePortfolioWithAI: generatePortfolioWithAI
  };
})(window);
