/**
 * generate_furigana.js
 *
 * Build-time script that uses kuroshiro (morphological analyzer) to add
 * context-aware furigana to all grammar content JSON files.
 *
 * Replaces the old runtime dictionary approach which couldn't handle
 * context-dependent kanji readings (e.g., 降る = ふる vs 降りる = おりる).
 *
 * Usage (from tools/grammar): npm run generate-furigana
 */

const fs = require('fs');
const path = require('path');
const Kuroshiro = require('kuroshiro').default;
const KuromojiAnalyzer = require('kuroshiro-analyzer-kuromoji');

const dataDir = path.join(__dirname, '..', '..', 'grammar-data');
// Side files the app does not read (the combined copy, the furigana report) stay out of grammar-data/.
const outDir = path.join(__dirname, 'out');
const contentDir = path.join(dataDir, 'grammar_content');
const localFile = path.join(outDir, 'grammar_content_local.json');

let kuroshiro;

// ─── Helpers ────────────────────────────────────────────────────────

function isKanji(char) {
    const code = char.charCodeAt(0);
    return code >= 0x4E00 && code <= 0x9FAF;
}

function containsKanji(text) {
    return /[\u4E00-\u9FAF]/.test(text);
}

/**
 * Convert kuroshiro's ruby HTML output back to parenthetical format.
 * <ruby>漢<rp>(</rp><rt>かん</rt><rp>)</rp></ruby>字 → 漢（かん）字
 */
function rubyToParenthetical(html) {
    let result = html;
    // With rp tags
    result = result.replace(/<ruby>(.*?)<rp>\(<\/rp><rt>(.*?)<\/rt><rp>\)<\/rp><\/ruby>/g, (_, kanji, reading) => {
        if (!reading || reading.trim() === '') return kanji;
        return `${kanji}（${reading}）`;
    });
    // Without rp tags (fallback)
    result = result.replace(/<ruby>(.*?)<rt>(.*?)<\/rt><\/ruby>/g, (_, kanji, reading) => {
        if (!reading || reading.trim() === '') return kanji;
        return `${kanji}（${reading}）`;
    });
    return result;
}

/**
 * Process a plain text segment (no existing furigana) through kuroshiro.
 * Returns text with furigana in parenthetical format.
 */
async function processWithKuroshiro(text) {
    if (!text || !containsKanji(text)) return text;

    try {
        const html = await kuroshiro.convert(text, {
            mode: 'furigana',
            to: 'hiragana'
        });
        return rubyToParenthetical(html);
    } catch (e) {
        console.warn(`  Warning: kuroshiro failed on "${text.substring(0, 40)}...": ${e.message}`);
        return text;
    }
}

// Regex to match existing parenthetical furigana: kanji（reading）
const FURIGANA_REGEX = /([\u4E00-\u9FAF]+)（([\u3040-\u309F\u30A0-\u30FF]+)）/g;

/**
 * Add furigana to a text string, preserving existing Tofugu furigana.
 *
 * 1. Splits text into segments: already-annotated vs plain
 * 2. Runs kuroshiro only on plain segments
 * 3. Reassembles with all furigana in parenthetical format
 */
async function addFuriganaToText(text) {
    if (!text || typeof text !== 'string') return text;
    if (!containsKanji(text)) return text;

    // Split text into segments: those with existing furigana and those without
    const segments = [];
    let lastIndex = 0;

    // Reset regex state
    FURIGANA_REGEX.lastIndex = 0;
    let match;

    while ((match = FURIGANA_REGEX.exec(text)) !== null) {
        // Plain text before this furigana match
        if (match.index > lastIndex) {
            segments.push({ type: 'plain', text: text.slice(lastIndex, match.index) });
        }
        // Existing furigana — keep as-is
        segments.push({ type: 'furigana', text: match[0] });
        lastIndex = match.index + match[0].length;
    }

    // Remaining text after last furigana
    if (lastIndex < text.length) {
        segments.push({ type: 'plain', text: text.slice(lastIndex) });
    }

    // Process plain segments with kuroshiro
    const processed = [];
    for (const seg of segments) {
        if (seg.type === 'furigana') {
            processed.push(seg.text);
        } else {
            processed.push(await processWithKuroshiro(seg.text));
        }
    }

    return processed.join('');
}

// ─── File Processing ────────────────────────────────────────────────

/**
 * Process all Japanese text fields in a grammar content object.
 */
async function processGrammarContent(data) {
    // Process description
    if (data.description) {
        data.description = await addFuriganaToText(data.description);
    }

    // Process content array (primary structured content)
    if (data.content && Array.isArray(data.content)) {
        for (const block of data.content) {
            if (block.type === 'paragraph' && block.text) {
                block.text = await addFuriganaToText(block.text);
            } else if ((block.type === 'example' || block.type === 'formula') && block.japanese) {
                block.japanese = await addFuriganaToText(block.japanese);
            } else if (block.type === 'table' && block.rows) {
                for (const row of block.rows) {
                    for (let i = 0; i < row.length; i++) {
                        row[i] = await addFuriganaToText(row[i]);
                    }
                }
            }
            // Skip headings — they're display labels
        }
    }

    // Process backward-compat arrays
    if (data.sections && Array.isArray(data.sections)) {
        for (let i = 0; i < data.sections.length; i++) {
            data.sections[i] = await addFuriganaToText(data.sections[i]);
        }
    }
    if (data.examples && Array.isArray(data.examples)) {
        for (const ex of data.examples) {
            if (ex.japanese) {
                ex.japanese = await addFuriganaToText(ex.japanese);
            }
        }
    }
    if (data.tables && Array.isArray(data.tables)) {
        for (const table of data.tables) {
            for (const row of table) {
                for (let i = 0; i < row.length; i++) {
                    row[i] = await addFuriganaToText(row[i]);
                }
            }
        }
    }

    return data;
}

// ─── Discrepancy Detection ──────────────────────────────────────────

/**
 * Compare existing Tofugu furigana with what kuroshiro would produce.
 * Logs differences for review (Tofugu readings are kept as authoritative).
 */
async function detectDiscrepancies(text, context) {
    if (!text || typeof text !== 'string') return [];

    const discrepancies = [];
    FURIGANA_REGEX.lastIndex = 0;
    let match;

    while ((match = FURIGANA_REGEX.exec(text)) !== null) {
        const kanji = match[1];
        const tofuguReading = match[2];

        try {
            const html = await kuroshiro.convert(kanji, {
                mode: 'furigana',
                to: 'hiragana'
            });
            // Extract reading from kuroshiro output
            const readingMatch = html.match(/<rt>(.*?)<\/rt>/);
            if (readingMatch && readingMatch[1]) {
                const kuroshiroReading = readingMatch[1];
                if (kuroshiroReading !== tofuguReading) {
                    discrepancies.push({
                        context,
                        kanji,
                        tofugu: tofuguReading,
                        kuroshiro: kuroshiroReading
                    });
                }
            }
        } catch (e) {
            // Skip verification errors
        }
    }

    return discrepancies;
}

// ─── Main ───────────────────────────────────────────────────────────

async function main() {
    console.log('=== Furigana Generation with Kuroshiro ===\n');

    // Initialize kuroshiro
    console.log('Initializing kuroshiro with kuromoji analyzer...');
    kuroshiro = new Kuroshiro();
    await kuroshiro.init(new KuromojiAnalyzer());
    console.log('Kuroshiro initialized.\n');

    // Process individual grammar files
    const files = fs.readdirSync(contentDir).filter(f => f.endsWith('.json'));
    console.log(`Processing ${files.length} grammar files...\n`);

    const allDiscrepancies = [];
    let totalProcessed = 0;

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const filePath = path.join(contentDir, file);
        const progress = `[${i + 1}/${files.length}]`;

        process.stdout.write(`${progress} ${file}...`);

        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

        // Detect discrepancies before processing (compare Tofugu vs kuroshiro)
        if (data.description) {
            const d = await detectDiscrepancies(data.description, `${file}:description`);
            allDiscrepancies.push(...d);
        }
        if (data.content) {
            for (const block of data.content) {
                const text = block.text || block.japanese || '';
                if (text) {
                    const d = await detectDiscrepancies(text, `${file}:content[${block.type}]`);
                    allDiscrepancies.push(...d);
                }
            }
        }

        // Process with kuroshiro
        const processed = await processGrammarContent(data);

        // Write back
        fs.writeFileSync(filePath, JSON.stringify(processed, null, 2));
        totalProcessed++;
        console.log(' done');
    }

    // Process combined local file
    if (fs.existsSync(localFile)) {
        console.log('\nProcessing grammar_content_local.json...');
        const localData = JSON.parse(fs.readFileSync(localFile, 'utf8'));

        if (localData.grammar_points && Array.isArray(localData.grammar_points)) {
            for (let i = 0; i < localData.grammar_points.length; i++) {
                const point = localData.grammar_points[i];
                process.stdout.write(`  [${i + 1}/${localData.grammar_points.length}] ${point.slug || 'unknown'}...`);
                await processGrammarContent(point);
                console.log(' done');
            }
            fs.writeFileSync(localFile, JSON.stringify(localData, null, 2));
            console.log('grammar_content_local.json updated.');
        }
    }

    // Summary
    console.log(`\n=== Summary ===`);
    console.log(`Files processed: ${totalProcessed}`);
    console.log(`Discrepancies found: ${allDiscrepancies.length}`);

    if (allDiscrepancies.length > 0) {
        fs.mkdirSync(outDir, { recursive: true });
        const reportPath = path.join(outDir, 'furigana_discrepancies.json');
        fs.writeFileSync(reportPath, JSON.stringify(allDiscrepancies, null, 2));
        console.log(`Discrepancy report saved to: ${reportPath}`);
        console.log('\nSample discrepancies (Tofugu reading kept as authoritative):');
        allDiscrepancies.slice(0, 10).forEach(d => {
            console.log(`  ${d.kanji}: Tofugu="${d.tofugu}" vs Kuroshiro="${d.kuroshiro}" (${d.context})`);
        });
    }

    console.log('\nDone!');
}

main().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
