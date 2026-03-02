

# AI Portfolio Generator

An AI-powered web application that helps students and developers quickly create a professional portfolio website. Users can select a template, enter their details, generate AI-enhanced content, preview the portfolio, and publish it with a shareable local link.

---

# Problem

Many students and job seekers struggle to create a professional portfolio because it requires design skills, coding knowledge, and time. Existing portfolio builders often result in generic websites that don’t highlight a person’s strengths effectively.

---

# Solution

AI Portfolio Generator simplifies portfolio creation by:

* Providing multiple professionally designed templates
* Using AI to generate portfolio content
* Allowing real-time preview and editing
* Enabling quick publishing with a custom username

This allows users to create a working portfolio in just a few minutes.

---

# Features

## Template Selection

Users can choose from multiple templates:

* Modern SaaS
* Minimal
* Developer Dark
* Creative Gradient
* Glassmorphism

Each template has its own:

* Layout
* Fonts
* Hero section
* Color scheme

---

## Step-by-Step Portfolio Builder

Users fill in their details through a multi-step form:

* Name and role
* Bio
* Skills
* Projects
* Education
* GitHub / LinkedIn links

---

## AI Content Generation

The app integrates AI to generate:

* Professional summaries
* Headlines
* Project descriptions
* Skill explanations

---

## Live Preview & Editing

Users can:

* Preview their portfolio instantly
* Edit content directly
* Customize before publishing

---

## Publish Portfolio

Users can publish their portfolio with a unique slug.

Example:

```
http://localhost:3000/p/john-doe
```

The selected template is preserved in the published version.

---

# Project Flow

1. Landing Page
2. Login
3. Select Template
4. Fill Portfolio Details
5. AI Generates Content
6. Preview Portfolio
7. Publish Portfolio

---

# Tech Stack

Frontend

* HTML
* CSS
* JavaScript

Backend

* Node.js
* Express.js

AI Integration

* Google Gemini API

Storage

* JSON
* CSV

---

# Project Structure

```
ai_portfolio_generator
│
├── public
│   ├── index.html
│   ├── templates.html
│   ├── builder.html
│   ├── preview.html
│
├── templates
│   ├── templateRegistry.js
│   ├── templateLoader.js
│   ├── themes.css
│
├── data
│   └── portfolios
│
├── server.js
└── README.md
```

---

# How to Run the Project

Clone the repository

```
git clone https://github.com/naushatendulkar/ai_portfolio_generator.git
```

Go to project folder

```
cd ai_portfolio_generator
```

Install dependencies

```
npm install
```

Start the server

```
node server.js
```

Open in browser

```
http://localhost:3000
```

---

# Future Scope

* Public hosting for portfolios
* User dashboard
* GitHub integration
* Resume upload with AI parsing
* Portfolio analytics
* Template marketplace
* Custom domains

---



# Author

Nausha
Hackathon Project – AI Portfolio Generator


