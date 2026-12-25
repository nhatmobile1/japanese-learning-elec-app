const https = require('https');
const fs = require('fs');
const path = require('path');

// Load grammar data
const dataDir = path.join(__dirname, '..', '..', 'grammar-data');
// Side files the app does not read (the combined copy, the furigana report) stay out of grammar-data/.
const outDir = path.join(__dirname, 'out');
const grammarData = JSON.parse(fs.readFileSync(path.join(dataDir, 'tofugu_grammar_complete.json'), 'utf8'));
const grammarPoints = grammarData.grammar_points;

// Create content directory
const contentDir = path.join(dataDir, 'grammar_content');
if (!fs.existsSync(contentDir)) {
    fs.mkdirSync(contentDir);
}

// Simple HTML to text converter
function htmlToText(html) {
    return html
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();
}

// Convert ruby tags to readable format with furigana in parentheses
function processRubyTags(html) {
    let result = html;

    // Handle ruby with rp tags: <ruby>kanji<rp>(</rp><rt>reading</rt><rp>)</rp></ruby>
    result = result.replace(/<ruby>([^<]*)<rp>[^<]*<\/rp><rt>([^<]*)<\/rt><rp>[^<]*<\/rp><\/ruby>/gi, '$1（$2）');

    // Handle ruby without rp tags: <ruby>kanji<rt>reading</rt></ruby>
    result = result.replace(/<ruby>([^<]*)<rt>([^<]*)<\/rt><\/ruby>/gi, '$1（$2）');

    // Handle nested/complex ruby tags with spans or other elements
    // Match: <ruby><span class="...">kanji</span><rt>reading</rt></ruby>
    result = result.replace(/<ruby><[^>]+>([^<]*)<\/[^>]+><rt>([^<]*)<\/rt><\/ruby>/gi, '$1（$2）');

    // Handle any remaining ruby tags more liberally
    result = result.replace(/<ruby>([\s\S]*?)<rt>([\s\S]*?)<\/rt><\/ruby>/gi, (match, kanji, reading) => {
        // Clean up any remaining HTML in kanji/reading
        const cleanKanji = kanji.replace(/<[^>]+>/g, '').trim();
        const cleanReading = reading.replace(/<[^>]+>/g, '').trim();
        return cleanKanji + '（' + cleanReading + '）';
    });

    return result;
}

// Clean HTML but preserve Japanese text structure
function cleanExampleHtml(html) {
    let text = processRubyTags(html);
    // Remove HTML tags but keep text
    text = text
        .replace(/<strong>/gi, '')
        .replace(/<\/strong>/gi, '')
        .replace(/<em>/gi, '')
        .replace(/<\/em>/gi, '')
        .replace(/<i><\/i>/gi, '')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();
    return text;
}

// Extract content from HTML - NEW VERSION with ordered content blocks
function extractContent(html) {
    const result = {
        title: '',
        description: '',
        content: [],      // NEW: Ordered array of content blocks
        sections: [],     // Keep for backwards compatibility
        examples: [],     // Keep for backwards compatibility
        tables: [],       // Keep for backwards compatibility
        headings: []      // Keep for backwards compatibility
    };

    // Extract title from article header
    const titleMatch = html.match(/<h1[^>]*class="[^"]*article-title[^"]*"[^>]*>([\s\S]*?)<\/h1>/i) ||
                       html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    if (titleMatch) {
        result.title = htmlToText(titleMatch[1]);
    }

    // Extract short explanation/description
    const shortExpMatch = html.match(/<div[^>]*class=['"]short-explanation['"][^>]*>([\s\S]*?)<\/div>/i);
    if (shortExpMatch) {
        result.description = cleanExampleHtml(shortExpMatch[1]);
    }

    // Extract main content area
    const contentMatch = html.match(/<article[^>]*class="[^"]*article-content[^"]*"[^>]*>([\s\S]*?)<\/article>/i) ||
                        html.match(/<div[^>]*class="[^"]*main-column[^"]*"[^>]*>([\s\S]*?)<\/div>/i) ||
                        html.match(/<article[^>]*>([\s\S]*?)<\/article>/i);

    if (contentMatch) {
        const articleHtml = contentMatch[1];

        // Parse content in document order by finding all relevant elements with their positions
        const elements = [];

        // Find headings (h2, h3, h4)
        const headingRegex = /<h([2-4])([^>]*)>([\s\S]*?)<\/h\1>/gi;
        let match;
        while ((match = headingRegex.exec(articleHtml)) !== null) {
            const level = parseInt(match[1]);
            const attrs = match[2];
            const text = htmlToText(match[3]);
            const idMatch = attrs.match(/id="([^"]*)"/);
            const id = idMatch ? idMatch[1] : '';

            elements.push({
                position: match.index,
                type: 'heading',
                level: level,
                id: id,
                text: text
            });

            // Also add to headings array for backwards compatibility
            if (id) {
                result.headings.push({ level, id, text });
            }
        }

        // Find paragraphs
        const paragraphRegex = /<p([^>]*)>([\s\S]*?)<\/p>/gi;
        while ((match = paragraphRegex.exec(articleHtml)) !== null) {
            let text = processRubyTags(match[2]);
            text = htmlToText(text);
            if (text.length > 20) {
                elements.push({
                    position: match.index,
                    type: 'paragraph',
                    text: text
                });
                result.sections.push(text);
            }
        }

        // Find example sentences (<ul class="example-sentence">)
        const exampleRegex = /<ul[^>]*class="[^"]*example-sentence[^"]*"[^>]*>([\s\S]*?)<\/ul>/gi;
        while ((match = exampleRegex.exec(articleHtml)) !== null) {
            const ulContent = match[1];
            const liMatches = ulContent.match(/<li[^>]*>([\s\S]*?)<\/li>/gi) || [];

            if (liMatches.length >= 2) {
                const japanese = cleanExampleHtml(liMatches[0].replace(/<\/?li[^>]*>/gi, ''));
                const english = cleanExampleHtml(liMatches[1].replace(/<\/?li[^>]*>/gi, ''));
                if (japanese) {
                    const example = { japanese, english: english || '' };
                    elements.push({
                        position: match.index,
                        type: 'example',
                        ...example
                    });
                    result.examples.push(example);
                }
            } else if (liMatches.length === 1) {
                const text = cleanExampleHtml(liMatches[0].replace(/<\/?li[^>]*>/gi, ''));
                if (text) {
                    const example = { japanese: text, english: '' };
                    elements.push({
                        position: match.index,
                        type: 'example',
                        ...example
                    });
                    result.examples.push(example);
                }
            }
        }

        // Find blockquote formulas
        const blockquoteRegex = /<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi;
        while ((match = blockquoteRegex.exec(articleHtml)) !== null) {
            const formula = cleanExampleHtml(match[1]);
            if (formula && formula.length > 0) {
                const example = { japanese: formula, english: '', type: 'formula' };
                elements.push({
                    position: match.index,
                    type: 'example',
                    ...example
                });
                result.examples.push(example);
            }
        }

        // Find tables
        const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/gi;
        while ((match = tableRegex.exec(articleHtml)) !== null) {
            const tableHtml = match[1];
            const rows = [];
            const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
            let rowMatch;
            while ((rowMatch = rowRegex.exec(tableHtml)) !== null) {
                const rowHtml = rowMatch[1];
                const cells = [];
                const cellRegex = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
                let cellMatch;
                while ((cellMatch = cellRegex.exec(rowHtml)) !== null) {
                    const cellText = cleanExampleHtml(cellMatch[1]);
                    if (cellText) {
                        cells.push(cellText);
                    }
                }
                if (cells.length > 0) {
                    rows.push(cells);
                }
            }
            if (rows.length > 0) {
                elements.push({
                    position: match.index,
                    type: 'table',
                    rows: rows
                });
                result.tables.push(rows);
            }
        }

        // Sort elements by their position in the document
        elements.sort((a, b) => a.position - b.position);

        // Build the ordered content array (without position field)
        result.content = elements.map(el => {
            const { position, ...rest } = el;
            return rest;
        });
    }

    // If sections are empty, try to get any meaningful text
    if (result.sections.length === 0) {
        const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
        if (bodyMatch) {
            const text = htmlToText(bodyMatch[1]);
            result.sections = text.split(/\.\s+/).filter(s => s.length > 50).slice(0, 20);
        }
    }

    return result;
}

// Fetch a single URL
function fetchUrl(url) {
    return new Promise((resolve, reject) => {
        const urlObj = new URL(url);
        const options = {
            hostname: urlObj.hostname,
            path: urlObj.pathname,
            method: 'GET',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
            }
        };

        const req = https.request(options, (res) => {
            let data = '';

            // Handle redirects
            if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                fetchUrl(res.headers.location).then(resolve).catch(reject);
                return;
            }

            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve({ statusCode: res.statusCode, data }));
        });

        req.on('error', reject);
        req.setTimeout(30000, () => {
            req.destroy();
            reject(new Error('Timeout'));
        });
        req.end();
    });
}

// Process all grammar points
async function fetchAllGrammar() {
    const results = [];
    const errors = [];

    console.log(`Starting to fetch ${grammarPoints.length} grammar points...`);
    console.log('This may take a while. Progress will be shown below.\n');

    for (let i = 0; i < grammarPoints.length; i++) {
        const point = grammarPoints[i];
        const progress = `[${i + 1}/${grammarPoints.length}]`;

        try {
            console.log(`${progress} Fetching: ${point.title}...`);

            const response = await fetchUrl(point.url);

            if (response.statusCode === 200) {
                const content = extractContent(response.data);
                content.id = point.id;
                content.slug = point.slug;
                content.originalUrl = point.url;
                content.categories = point.categories;

                // Use original title/description if extraction failed
                if (!content.title) content.title = point.title;
                if (content.sections.length === 0) {
                    content.sections = [point.description];
                }

                results.push(content);

                // Save individual file
                const filename = path.join(contentDir, `${point.slug}.json`);
                fs.writeFileSync(filename, JSON.stringify(content, null, 2));

                const exampleCount = content.examples.length;
                const contentBlocks = content.content.length;
                console.log(`${progress} ✓ Saved: ${point.slug}.json (${contentBlocks} blocks, ${exampleCount} examples)`);
            } else {
                console.log(`${progress} ✗ Failed (HTTP ${response.statusCode}): ${point.title}`);
                errors.push({ point, error: `HTTP ${response.statusCode}` });

                // Save with original data as fallback
                results.push({
                    id: point.id,
                    slug: point.slug,
                    title: point.title,
                    originalUrl: point.url,
                    categories: point.categories,
                    content: [],
                    sections: [point.description],
                    examples: [],
                    tables: [],
                    headings: [],
                    fetchError: true
                });
            }
        } catch (error) {
            console.log(`${progress} ✗ Error: ${point.title} - ${error.message}`);
            errors.push({ point, error: error.message });

            // Save with original data as fallback
            results.push({
                id: point.id,
                slug: point.slug,
                title: point.title,
                originalUrl: point.url,
                categories: point.categories,
                content: [],
                sections: [point.description],
                examples: [],
                tables: [],
                headings: [],
                fetchError: true
            });
        }

        // Small delay to be respectful to the server
        await new Promise(r => setTimeout(r, 500));
    }

    // Save combined file
    const combinedData = {
        source: 'Tofugu Japanese Grammar',
        fetchedDate: new Date().toISOString(),
        totalPoints: results.length,
        grammar_points: results
    };

    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(
        path.join(outDir, 'grammar_content_local.json'),
        JSON.stringify(combinedData, null, 2)
    );

    console.log('\n========================================');
    console.log(`Completed! Successfully fetched: ${results.length - errors.length}/${grammarPoints.length}`);
    if (errors.length > 0) {
        console.log(`Failed: ${errors.length}`);
    }
    console.log('========================================');
    console.log('\nFiles saved:');
    console.log(`- Individual files in: ${contentDir}/`);
    console.log(`- Combined file: ${path.join(outDir, 'grammar_content_local.json')}`);
}

fetchAllGrammar().catch(console.error);
