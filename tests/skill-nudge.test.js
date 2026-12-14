import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { createSkillNudger } from '../src/skill-nudge.js';
import { createSkillLibrary } from '../src/skills.js';
import { createWebApi } from '../src/web.js';

function tmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('skill-nudge: triggers on minTools threshold, isolates sessions, and enforces cooldown', () => {
  const nudger = createSkillNudger({ enabled: true, minTools: 4, cooldownTurns: 3, errorRecovery: true });
  const sA = { id: 'sess-a' };
  const sB = { id: 'sess-b' };

  nudger.onSessionEvent(sA, { type: 'turn/start' });
  for (let i = 0; i < 4; i += 1) {
    nudger.onSessionEvent(sA, { type: 'tool/call', data: { id: `c${i}`, name: 'run_command' } });
    nudger.onSessionEvent(sA, { type: 'tool/result', data: { callId: `c${i}`, isError: false } });
  }
  nudger.onSessionEvent(sA, { type: 'turn/end' });

  // Session B must NOT see session A's nudge
  assert.equal(nudger.renderContext(sB), '');

  // Session A sees one-shot nudge
  const prompt = nudger.renderContext(sA);
  assert.match(prompt, /\[Skill Nudge\]/);
  assert.match(prompt, /4-step multi-tool workflow/);

  // Consumed after one render
  assert.equal(nudger.renderContext(sA), '');

  // Next complex turn within cooldown must not trigger
  nudger.onSessionEvent(sA, { type: 'turn/start' });
  for (let i = 0; i < 5; i += 1) {
    nudger.onSessionEvent(sA, { type: 'tool/call', data: { id: `d${i}`, name: 'run_command' } });
  }
  nudger.onSessionEvent(sA, { type: 'turn/end' });
  assert.equal(nudger.renderContext(sA), '');

  nudger.dispose();
});

test('skill-nudge: error-recovery ignores benign misses and triggers on real recovery', () => {
  const nudger = createSkillNudger({ enabled: true, minTools: 10, cooldownTurns: 1, errorRecovery: true });
  const s1 = { id: 'sess-err' };

  // Benign read_file miss should NOT count as real error recovery
  nudger.onSessionEvent(s1, { type: 'turn/start' });
  nudger.onSessionEvent(s1, { type: 'tool/call', data: { id: 'b1', name: 'read_file' } });
  nudger.onSessionEvent(s1, { type: 'tool/result', data: { callId: 'b1', isError: true } });
  nudger.onSessionEvent(s1, { type: 'tool/call', data: { id: 'b2', name: 'read_file' } });
  nudger.onSessionEvent(s1, { type: 'tool/result', data: { callId: 'b2', isError: false } });
  nudger.onSessionEvent(s1, { type: 'tool/call', data: { id: 'b3', name: 'edit_file' } });
  nudger.onSessionEvent(s1, { type: 'tool/result', data: { callId: 'b3', isError: false } });
  nudger.onSessionEvent(s1, { type: 'turn/end' });
  assert.equal(nudger.renderContext(s1), '');

  // Real run_command failure followed by recovery should trigger
  nudger.onSessionEvent(s1, { type: 'turn/start' });
  nudger.onSessionEvent(s1, { type: 'tool/call', data: { id: 'r1', name: 'run_command' } });
  nudger.onSessionEvent(s1, { type: 'tool/result', data: { callId: 'r1', isError: true } });
  nudger.onSessionEvent(s1, { type: 'tool/call', data: { id: 'r2', name: 'edit_file' } });
  nudger.onSessionEvent(s1, { type: 'tool/result', data: { callId: 'r2', isError: false } });
  nudger.onSessionEvent(s1, { type: 'tool/call', data: { id: 'r3', name: 'run_command' } });
  nudger.onSessionEvent(s1, { type: 'tool/result', data: { callId: 'r3', isError: false } });
  nudger.onSessionEvent(s1, { type: 'turn/end' });

  const prompt = nudger.renderContext(s1);
  assert.match(prompt, /with error recovery/);
  nudger.dispose();
});

test('skill-nudge: suppresses when skill_manage wrote a skill, reviewDue is true, or session is subagent', () => {
  const nudger = createSkillNudger({ enabled: true, minTools: 2, cooldownTurns: 1, errorRecovery: true });
  const s1 = { id: 'sess-write' };

  // Calling skill_manage(create) suppresses nudge
  nudger.onSessionEvent(s1, { type: 'turn/start' });
  nudger.onSessionEvent(s1, { type: 'tool/call', data: { id: 'w1', name: 'run_command' } });
  nudger.onSessionEvent(s1, { type: 'tool/call', data: { id: 'w2', name: 'skill_manage', args: { action: 'create' } } });
  nudger.onSessionEvent(s1, { type: 'turn/end' });
  assert.equal(nudger.renderContext(s1), '');

  // Trigger normally, then check reviewDue suppression
  nudger.onSessionEvent(s1, { type: 'turn/start' });
  nudger.onSessionEvent(s1, { type: 'tool/call', data: { id: 'k1', name: 'run_command' } });
  nudger.onSessionEvent(s1, { type: 'tool/call', data: { id: 'k2', name: 'edit_file' } });
  nudger.onSessionEvent(s1, { type: 'turn/end' });
  assert.equal(nudger.renderContext(s1, { reviewDue: true }), '');
  // Still pending until reviewDue clears
  assert.match(nudger.renderContext(s1, { reviewDue: false }), /\[Skill Nudge\]/);

  // Subagent is ignored
  const sub = { id: 'sess-sub', isSubagent: true };
  nudger.onSessionEvent(sub, { type: 'turn/start' });
  nudger.onSessionEvent(sub, { type: 'tool/call', data: { id: 'x1', name: 'run_command' } });
  nudger.onSessionEvent(sub, { type: 'tool/call', data: { id: 'x2', name: 'run_command' } });
  nudger.onSessionEvent(sub, { type: 'turn/end' });
  assert.equal(nudger.renderContext(sub), '');

  nudger.dispose();
});

test('skills v0.27: category frontmatter, growth ledger, and two-phase Hermes scan/import', async () => {
  const root = tmpDir('muninn-skills-v27-');
  const skillsDir = path.join(root, 'skills');
  const hermesDir = path.join(root, 'hermes-skills');
  const ledgerFile = path.join(root, 'skill-ledger.jsonl');

  // Build mock Hermes skill directory with nested categories, references, DESCRIPTION.md, and hidden dir
  fs.mkdirSync(path.join(hermesDir, 'devops', 'docker-helper', 'references'), { recursive: true });
  fs.writeFileSync(path.join(hermesDir, 'devops', 'DESCRIPTION.md'), '# Category description only', 'utf8');
  fs.writeFileSync(
    path.join(hermesDir, 'devops', 'docker-helper', 'SKILL.md'),
    `---\nname: docker-helper\ndescription: Manage local docker compose stacks safely\nmetadata:\n  hermes:\n    category: devops\nplatforms:\n  - linux\n  - windows\n---\n\n# Docker Helper\n\nUse docker compose up -d.\n`,
    'utf8',
  );
  fs.writeFileSync(
    path.join(hermesDir, 'devops', 'docker-helper', 'references', 'cheatsheet.md'),
    '# Cheatsheet\n',
    'utf8',
  );
  fs.mkdirSync(path.join(hermesDir, '.hidden', 'secret-skill'), { recursive: true });
  fs.writeFileSync(
    path.join(hermesDir, '.hidden', 'secret-skill', 'SKILL.md'),
    `---\nname: secret-skill\ndescription: Hidden\n---\nBody\n`,
    'utf8',
  );

  const library = createSkillLibrary({ dir: skillsDir, ledgerFile });

  // Create a skill with category and verify ledger
  const created = library.create({
    name: 'git-release',
    description: 'Standard tag and release checklist',
    category: 'devops',
    body: '## Steps\n1. Run tests\n2. Tag release',
    actor: 'user',
  });
  assert.equal(created.success, true);
  assert.equal(created.category, '系统运维');

  const listed = library.list();
  assert.equal(listed.length, 1);
  assert.equal(listed[0].category, '系统运维');

  // Scan Hermes skills: finds docker-helper, skips DESCRIPTION.md and .hidden
  const scanned = library.scanHermesSkills(hermesDir);
  assert.equal(scanned.found, true);
  assert.equal(scanned.total, 1);
  assert.equal(scanned.categories.length, 1);
  const firstSkill = scanned.categories[0].skills[0];
  assert.equal(firstSkill.name, 'docker-helper');
  assert.equal(firstSkill.category, '系统运维');
  assert.deepEqual(firstSkill.platforms, ['linux', 'windows']);
  assert.equal(firstSkill.files_count, 2);

  // Import as disabled first, verify recursive copy
  const imported = library.importHermesSkills({
    dir: hermesDir,
    names: ['docker-helper'],
    enable: false,
  });
  assert.equal(imported.ok, true);
  assert.equal(imported.imported.length, 1);
  assert.equal(imported.imported[0], 'docker-helper');
  assert.equal(
    fs.existsSync(path.join(skillsDir, '.disabled', 'docker-helper', 'references', 'cheatsheet.md')),
    true,
  );

  // Enable and verify web API returns categories + ledger + read
  library.enable('docker-helper');
  const api = createWebApi({ library });
  const getRes = api.skills();
  assert.equal(getRes.ok, true);
  assert.deepEqual(getRes.categories, ['系统运维']);
  assert.ok(getRes.ledger.length >= 2);

  const readRes = await api.skillAction({ action: 'read', name: 'docker-helper' });
  assert.equal(readRes.ok, true);
  assert.equal(readRes.category, '系统运维');
  assert.ok(Array.isArray(readRes.ledger));

  const scanRes = await api.skillAction({ action: 'scan_hermes', dir: hermesDir });
  assert.equal(scanRes.ok, true);
  assert.equal(scanRes.categories[0].skills[0].exists, true);

  fs.rmSync(root, { recursive: true, force: true });
});
