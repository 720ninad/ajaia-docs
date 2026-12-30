# AI Workflow - Ajaia Docs

## 1. AI Tools Used

I used GitHub Copilot in VS Code (Agent Mode) throughout the
development of this application.

I used it to assist with implementation, debugging, automated
testing, documentation and deployment configuration.

I chose React, Node.js and PostgreSQL for the application and
used Render for deployment.

I also used Playwright, driven by Copilot, for browser testing
and to record the captioned walkthrough video.

## 2. Where AI Accelerated Development

AI was particularly useful in the following areas:

- Generating the initial frontend and backend project structure.
- Integrating the TipTap rich-text editor with React.
- Implementing REST APIs, database queries and sharing permissions.
- Implementing file imports for TXT, Markdown and DOCX files.
- Generating automated test cases using Vitest and Supertest.
- Preparing Docker and Render deployment configurations.
- Scripting browser tests and the walkthrough recording with
  Playwright.

This reduced the time spent on repetitive implementation tasks
and helped deliver a working full-stack application within the
assignment timebox.

## 3. What Was Changed or Rejected

Several AI-generated implementations required further refinement.

### Incorrect autosave behaviour

Initially, opening an existing document triggered an
"Unsaved changes" message even when no content was modified.

Browser testing helped identify that changing the editor's
editable state was triggering an unnecessary update event.
The implementation was corrected to prevent unnecessary saves.

### User switching

The initial implementation retained the previously opened
document URL when switching accounts.

This was corrected so that users return to their own document
dashboard after switching accounts.

### View-only documents trying to autosave

While reviewing the recorded walkthrough, I noticed that a
viewer saw a red "Couldn't save: You have view-only access"
message after clicking inside a shared document.

The cause was subtle: TipTap adds an empty paragraph when a
document ends with a list or quote, even in read-only mode.
The generated code treated every editor update as a user edit,
so it tried to save on the viewer's behalf. The server
correctly rejected it with 403, but the user saw an error.

I changed it so only edits in an editable editor count as
unsaved changes, then verified on the live site that a viewer
sends no save requests and the status stays
"All changes saved".

### Realistic user experience

I requested that generic placeholder accounts and documents
be replaced with realistic Indian team members, business
documents and sharing scenarios.

This made the application easier to demonstrate and evaluate.

### What I rejected

- **The first walkthrough recording.** It showed the view-only
  error above, so I discarded it and re-recorded the video only
  after the fix was deployed and verified on the live site.
- **Letting the agent push to GitHub.** Copilot prepared the
  fix as a ready-made commit, but I chose to review and commit
  changes to my repository myself instead of giving the agent
  access to my account.

## 4. Engineering Decisions and Trade-offs

One important design decision was how to handle multiple users
editing the same document.

Instead of implementing complex real-time collaboration within
the limited timebox, the application uses version-based conflict
detection.

If two users modify the same document, the application detects
the conflict instead of silently overwriting someone's work.

The priority was to deliver reliable document editing,
persistence, file handling and sharing rather than introduce
multiple partially implemented features.

## 5. Verification and Testing

Verification included automated tests and AI-assisted browser
testing using Playwright.

Eight automated API tests passed, covering:

- Authentication and access control
- Document ownership and sharing permissions
- Document updates and persistence
- HTML sanitization and input validation
- Concurrent editing conflicts
- File imports and unsupported file rejection

After deploying the application on Render, Copilot also tested
the live application by importing a Markdown document, editing
and renaming it, refreshing the browser, and sharing it with
another account as a viewer.

The document retained its formatting, and the viewer was
correctly restricted from editing it.

The walkthrough video was recorded with a Playwright script
that drives the live site and checks each step, for example
that a viewer cannot type, that no save error appears, and
that the conflict banner is shown when two people edit at once.
Reviewing that recording is how the view-only autosave bug was
found.

Before submitting, I downloaded the repository from GitHub into
a clean folder and confirmed that `npm install`, the 8 tests,
the production build and `npm start` all work as described in
the README.

## 6. Key Takeaway

The most valuable aspect of using AI was the ability to move
quickly from an idea to a working implementation.

However, the autosave, user-switching and view-only issues
demonstrated that AI-generated code still requires validation
against actual user behaviour. The view-only bug only appeared
for documents ending in a list or quote, which the API tests
did not cover; reviewing the real product caught it.

AI accelerated development, while testing, product decisions
and scope management remained essential to delivering a
usable application.
