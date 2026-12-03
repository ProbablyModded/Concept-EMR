import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

for (const path of ['../index.html', '../src/index.html']) {
    test(`${path} uses compact accessible icons for session instructions and generation`, async () => {
        const html = await readFile(new URL(path, import.meta.url), 'utf8');
        const instructionsButton = html.match(/<button id="customInstructionsBtn"[\s\S]*?<\/button>/)?.[0] || '';
        const generateButton = html.match(/<button id="generateNoteBtn"[\s\S]*?<\/button>/)?.[0] || '';
        const generateState = html.match(/const updateGenerateNoteButtonState = \(\) => \{([\s\S]*?)\n            \};/)?.[1] || '';

        assert.match(instructionsButton, /session-header-icon-btn/);
        assert.match(instructionsButton, /aria-label="Custom AI Instructions"/);
        assert.match(instructionsButton, />⚙️<\/button>/);
        assert.doesNotMatch(instructionsButton, /Instructions<\/button>/);

        assert.match(generateButton, /session-header-icon-btn/);
        assert.match(generateButton, /aria-label="Generate Note"/);
        assert.match(generateButton, /<svg[^>]*aria-hidden="true"[^>]*>\s*<path d="M4 12h15M13 5l7 7-7 7"\//);
        assert.doesNotMatch(generateButton, />\s*Generate Note\s*</);
        assert.match(generateState, /generateNoteBtn\.title = actionLabel/);
        assert.match(generateState, /generateNoteBtn\.setAttribute\('aria-label', actionLabel\)/);
        assert.match(generateState, /generateNoteBtn\.setAttribute\('aria-busy', String\(isBusy\)\)/);
        assert.doesNotMatch(generateState, /generateNoteBtn\.textContent/);

        assert.match(html, /\.session-header-actions\s*\{[^}]*display:\s*flex[^}]*gap:\s*6px/);
        assert.match(html, /\.session-header-icon-btn\s*\{[^}]*width:\s*32px[^}]*height:\s*32px/);
    });
}
