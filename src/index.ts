import * as ts from 'typescript';
import * as glob from 'glob';
import * as fs from 'fs';
import * as path from 'path';

interface EvalCase {
  file: string;
  category: string;
  policy: string;
  name: string;
}

const evals: EvalCase[] = [];

function extractEvals(sourceFile: ts.SourceFile) {
  let currentCategory = 'Unknown';

  function visit(node: ts.Node) {
    if (ts.isCallExpression(node)) {
      const expr = node.expression;
      if (ts.isIdentifier(expr) && expr.text === 'describe') {
        const args = node.arguments;
        if (args.length > 0 && ts.isStringLiteral(args[0])) {
          currentCategory = args[0].text;
        }
      }
      if (ts.isIdentifier(expr) && expr.text === 'evalTest') {
        const args = node.arguments;
        if (args.length >= 2 && ts.isStringLiteral(args[0])) {
           const policy = args[0].text;
           let name = 'Unknown';
           const configArg = args[1];
           if (ts.isObjectLiteralExpression(configArg)) {
             for (const prop of configArg.properties) {
               if (ts.isPropertyAssignment(prop) && ts.isIdentifier(prop.name) && prop.name.text === 'name') {
                 if (ts.isStringLiteral(prop.initializer)) {
                   name = prop.initializer.text;
                 }
               }
             }
           }
           evals.push({ file: sourceFile.fileName, category: currentCategory, policy, name });
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
}

// Ensure the path correctly points to the peer gemini-cli repository
const searchPath = path.resolve(__dirname, '../../gemini-cli/evals/**/*.eval.ts');
const files = glob.sync(searchPath);

if (files.length === 0) {
    console.error(`No eval files found at ${searchPath}`);
    process.exit(1);
}

files.forEach(f => {
  const content = fs.readFileSync(f, 'utf-8');
  const sourceFile = ts.createSourceFile(f, content, ts.ScriptTarget.Latest, true);
  extractEvals(sourceFile);
});

// Taxonomy mapping based on heuristics from proposal
const taxonomy = [
  { id: 'Memory', match: ['memory', 'save', 'tracker'] },
  { id: 'Model Steering', match: ['steering', 'answer vs', 'frugal'] },
  { id: 'Validation Fidelity', match: ['validation', 'masking'] },
  { id: 'Delegation', match: ['delegation'] },
  { id: 'Tool Routing', match: ['git', 'shell', 'user', 'run_process'] },
  { id: 'Concurrency', match: ['parallel', 'concurrent'] },
  { id: 'Safety Guardrails', match: ['destructive', 'delete', 'rm'] }
];

const report: Record<string, { total: number, alwaysPasses: number }> = {};
taxonomy.forEach(t => report[t.id] = { total: 0, alwaysPasses: 0 });
let uncategorized = 0;

evals.forEach(ev => {
  const catText = (ev.category + ' ' + ev.name + ' ' + ev.file).toLowerCase();
  let matched = false;
  for (const tax of taxonomy) {
    if (tax.match.some(m => catText.includes(m))) {
       report[tax.id].total++;
       if (ev.policy === 'ALWAYS_PASSES') report[tax.id].alwaysPasses++;
       matched = true;
       break;
    }
  }
  if (!matched) uncategorized++;
});

console.log('# Gemini CLI - AST Eval Coverage Report\n');
console.log(`Total files parsed: ${files.length}`);
console.log(`Total evals extracted: ${evals.length}\n`);
console.log('| Behavioral Category | Evals Count | % ALWAYS_PASSES | Status |');
console.log('|:---|:---:|:---:|:---|');

for (const t of taxonomy) {
  const stats = report[t.id];
  const percent = stats.total > 0 ? Math.round((stats.alwaysPasses / stats.total) * 100) : 0;
  let status = '🔴 Gap';
  if (stats.total > 5) status = '🟢 Solid';
  else if (stats.total > 0) status = '🟡 Emerging';
  console.log(`| ${t.id} | ${stats.total} | ${percent}% | ${status} |`);
}
if (uncategorized > 0) {
    console.log(`\n*Note: ${uncategorized} parsed evals mapped to 'Other / Uncategorized' categories.*`);
}
