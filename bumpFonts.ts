import fs from 'fs';
import path from 'path';

const files = [
  'src/components/PromptWizard.tsx',
  'src/components/ProjectDashboard.tsx',
  'src/components/ProgressBar.tsx',
  'src/App.tsx'
];

for (const file of files) {
  const filePath = path.resolve(file);
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf8');
    content = content.replace(/text-\[8px\]/g, 'text-xs');
    content = content.replace(/text-\[9px\]/g, 'text-sm');
    content = content.replace(/text-\[10px\]/g, 'text-base');
    content = content.replace(/text-\[11px\]/g, 'text-lg');
    fs.writeFileSync(filePath, content, 'utf8');
  }
}
