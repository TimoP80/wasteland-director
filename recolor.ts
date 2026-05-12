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
    content = content.replace(/text-white/g, 'text-text-light');
    content = content.replace(/bg-rust/g, 'bg-wasteland-600 border border-terminal');
    content = content.replace(/text-rust/g, 'text-terminal');
    content = content.replace(/selection:bg-rust/g, 'selection:bg-terminal selection:text-black');
    content = content.replace(/selection:text-white/g, 'selection:text-black');
    fs.writeFileSync(filePath, content, 'utf8');
  }
}
