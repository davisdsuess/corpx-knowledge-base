#!/usr/bin/env node
/**
 * Front matter checker for the knowledge base.
 *
 * Every article in src/posts/<section>/posts/*.md must have the front matter the
 * layouts and the navigation rely on:
 *   - a non-empty `title` and `summary`
 *   - `eleventyNavigation` with `key`, `parent` and a numeric `order`
 * Navigation keys and `order` values must be unique within the same parent section,
 * otherwise the sidebar renders duplicates or an unstable order.
 *
 * Usage:
 *   node script/front-matter-checker.js [-d <posts directory>]
 *
 * Other options (for example -t, which the CI loop passes to every script) are ignored.
 * Exits with 1 and lists every problem if a check fails.
 */

const fs = require('fs');
const path = require('path');

const argv = process.argv.slice(2);
const dirFlag = argv.findIndex((arg) => arg === '-d' || arg === '--directory');
const postsDir = dirFlag >= 0 ? argv[dirFlag + 1] : path.join(__dirname, '..', 'src', 'posts');

// Collect article files: only markdown files inside a "posts" folder are articles.
const walk = (dir, files = []) => {
  fs.readdirSync(dir).forEach((name) => {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) {
      walk(full, files);
    } else if (full.endsWith('.md') && path.basename(path.dirname(full)) === 'posts') {
      files.push(full);
    }
  });
  return files;
};

// Minimal front matter reader for the flat/one-level YAML used in this project.
const readFrontMatter = (file) => {
  const text = fs.readFileSync(file, 'utf-8');
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) {
    return null;
  }
  const data = {};
  let parent = null;
  match[1].split(/\r?\n/).forEach((line) => {
    const nested = line.match(/^\s+([\w-]+):\s*(.*)$/);
    const top = line.match(/^([\w-]+):\s*(.*)$/);
    const clean = (value) => value.trim().replace(/^["']|["']$/g, '');
    if (top) {
      parent = top[1];
      data[parent] = top[2].trim() === '' ? {} : clean(top[2]);
    } else if (nested && parent && typeof data[parent] === 'object') {
      data[parent][nested[1]] = clean(nested[2]);
    }
  });
  return data;
};

const problems = [];
const keys = new Map();
const orders = new Map();
const files = walk(postsDir);

files.forEach((file) => {
  const rel = path.relative(process.cwd(), file);
  const fm = readFrontMatter(file);
  if (!fm) {
    problems.push(`${rel}: missing front matter`);
    return;
  }
  ['title', 'summary'].forEach((field) => {
    if (typeof fm[field] !== 'string' || fm[field] === '') {
      problems.push(`${rel}: missing or empty "${field}"`);
    }
  });
  const nav = fm.eleventyNavigation;
  if (!nav || typeof nav !== 'object') {
    problems.push(`${rel}: missing "eleventyNavigation"`);
    return;
  }
  ['key', 'parent'].forEach((field) => {
    if (!nav[field]) {
      problems.push(`${rel}: missing "eleventyNavigation.${field}"`);
    }
  });
  if (!/^\d+$/.test(nav.order || '')) {
    problems.push(`${rel}: "eleventyNavigation.order" must be a whole number`);
  }
  if (nav.key) {
    const keySlot = `${nav.parent}#${nav.key}`;
    if (keys.has(keySlot)) {
      problems.push(`${rel}: navigation key "${nav.key}" under "${nav.parent}" already used in ${keys.get(keySlot)}`);
    }
    keys.set(keySlot, rel);
  }
  if (nav.parent && nav.order) {
    const slot = `${nav.parent}#${nav.order}`;
    if (orders.has(slot)) {
      problems.push(`${rel}: order ${nav.order} under "${nav.parent}" already used in ${orders.get(slot)}`);
    }
    orders.set(slot, rel);
  }
});

if (problems.length > 0) {
  problems.forEach((problem) => console.error(problem));
  console.error(`Front matter check failed: ${problems.length} problem(s) in ${files.length} articles`);
  process.exit(1);
}
console.log(`Front matter OK in ${files.length} articles`);
