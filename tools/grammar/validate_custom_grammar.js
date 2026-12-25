#!/usr/bin/env node
// Validates all custom (source: "lessons") grammar content files.
const fs = require('fs');
const path = require('path');

const ALLOWED_CATEGORIES = new Set(['Adjective Form', 'Adverb', 'Clause', 'Clause Link', 'Conditional',
    'Demonstrative', 'Honorific', 'Noun', 'Particle', 'Phrase', 'Plurality', 'Prefix', 'Pronoun',
    'Suffix', 'Transitivity', 'Uncertainty', 'Verb', 'Verb Form', 'Vocabulary', 'だ/です']);
const ALLOWED_LEVELS = new Set(['N5', 'N4', 'N3', 'N2', 'N1']);
const BLOCK_TYPES = new Set(['heading', 'paragraph', 'formula', 'example', 'table']);

const dataDir = path.join(__dirname, '..', '..', 'grammar-data');
const contentDir = path.join(dataDir, 'grammar_content');
const tofugu = JSON.parse(fs.readFileSync(path.join(dataDir, 'tofugu_grammar_complete.json'), 'utf8'));
const tofuguSlugs = new Set(tofugu.grammar_points.map(p => p.slug));
const tofuguTitles = new Set(tofugu.grammar_points.map(p => p.title));

const errors = [];
const seenIds = new Set();
const seenTitles = new Set();
let count = 0;

for (const file of fs.readdirSync(contentDir).filter(f => f.endsWith('.json')).sort()) {
    let doc;
    try {
        doc = JSON.parse(fs.readFileSync(path.join(contentDir, file), 'utf8'));
    } catch (e) {
        errors.push(`${file}: invalid JSON — ${e.message}`);
        continue;
    }
    if (doc.source !== 'lessons') continue;
    count++;
    const ctx = file;
    const slug = file.replace(/\.json$/, '');

    if (doc.slug !== slug) errors.push(`${ctx}: slug "${doc.slug}" != filename`);
    if (!Number.isInteger(doc.id) || doc.id < 1001) errors.push(`${ctx}: id must be integer >= 1001`);
    if (seenIds.has(doc.id)) errors.push(`${ctx}: duplicate id ${doc.id}`);
    seenIds.add(doc.id);
    if (tofuguSlugs.has(doc.slug)) errors.push(`${ctx}: slug collides with Tofugu index`);
    if (tofuguTitles.has(doc.title) || seenTitles.has(doc.title)) errors.push(`${ctx}: duplicate title "${doc.title}"`);
    seenTitles.add(doc.title);
    if (!doc.title) errors.push(`${ctx}: missing title`);
    if (!doc.description) errors.push(`${ctx}: missing description`);
    if (doc.originalUrl) errors.push(`${ctx}: custom points must not have originalUrl`);
    if (!ALLOWED_LEVELS.has(doc.jlptLevel)) errors.push(`${ctx}: bad jlptLevel "${doc.jlptLevel}"`);
    if (!Array.isArray(doc.categories) || doc.categories.length === 0
        || !doc.categories.every(c => ALLOWED_CATEGORIES.has(c))) {
        errors.push(`${ctx}: bad categories ${JSON.stringify(doc.categories)}`);
    }
    if (!Array.isArray(doc.content) || doc.content.length === 0) {
        errors.push(`${ctx}: content array missing/empty`);
        continue;
    }
    for (const [i, block] of doc.content.entries()) {
        if (!BLOCK_TYPES.has(block.type)) errors.push(`${ctx}: content[${i}] bad type "${block.type}"`);
        if (block.type === 'table' && !Array.isArray(block.rows)) errors.push(`${ctx}: content[${i}] table missing rows`);
        if (block.type === 'example' && !block.japanese) errors.push(`${ctx}: content[${i}] example missing japanese`);
        if (block.type === 'example' && block.english === undefined) errors.push(`${ctx}: content[${i}] example missing english key`);
        const text = block.text || block.japanese || '';
        if (/[一-龯]\(/.test(text)) errors.push(`${ctx}: content[${i}] half-width paren after kanji (use full-width （）)`);
    }
    const exampleBlocks = doc.content.filter(b => b.type === 'example');
    if (exampleBlocks.length < 4) errors.push(`${ctx}: only ${exampleBlocks.length} example blocks (need >= 4)`);
    const mirrorCount = doc.content.filter(b => b.type === 'example' || b.type === 'formula').length;
    if (!Array.isArray(doc.examples) || doc.examples.length !== mirrorCount) {
        errors.push(`${ctx}: examples mirror has ${doc.examples ? doc.examples.length : 0} items, expected ${mirrorCount}`);
    }
    const headingBlocks = doc.content.filter(b => b.type === 'heading');
    if (!Array.isArray(doc.headings) || doc.headings.length !== headingBlocks.length) {
        errors.push(`${ctx}: headings mirror out of sync`);
    }
}

if (errors.length) {
    console.error(errors.join('\n'));
    console.error(`\nFAIL: ${errors.length} error(s) across ${count} custom files`);
    process.exit(1);
}
console.log(`OK: ${count} custom grammar files valid`);
