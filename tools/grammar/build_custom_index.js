#!/usr/bin/env node
// Regenerates grammar-data/custom_grammar.json from all source:"lessons" content files.
const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, '..', '..', 'grammar-data');
const contentDir = path.join(dataDir, 'grammar_content');

const points = fs.readdirSync(contentDir)
    .filter(f => f.endsWith('.json'))
    .map(f => JSON.parse(fs.readFileSync(path.join(contentDir, f), 'utf8')))
    .filter(d => d.source === 'lessons')
    .sort((a, b) => a.id - b.id)
    .map(d => ({
        id: d.id,
        title: d.title,
        description: d.description,
        categories: d.categories,
        slug: d.slug,
        source: 'lessons',
        jlptLevel: d.jlptLevel,
    }));

fs.writeFileSync(path.join(dataDir, 'custom_grammar.json'),
    JSON.stringify({ grammar_points: points }, null, 2) + '\n');
console.log(`Wrote ${points.length} custom points to grammar-data/custom_grammar.json`);
