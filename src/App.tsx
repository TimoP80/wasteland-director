import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import ProjectDashboard from './components/ProjectDashboard';
import PromptWizard from './components/PromptWizard';
import type { CinematicProject } from './lib/gemini';
import { Film, RadioTower } from 'lucide-react';

export default function App() {
  const [project, setProject] = useState<CinematicProject | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  return (
    <div className="h-screen bg-wasteland-950 text-text-dim selection:bg-wasteland-600 border border-terminal selection:text-text-light font-mono overflow-hidden flex flex-col crt-screen rust-panel">
      <div className="scanline"></div>
      
      {/* Top Navigation / Header */}
      <header className="h-12 border-b border-wasteland-700 bg-wasteland-800 flex items-center justify-between px-4 z-40 sticky top-0">
        <div className="flex items-center gap-4">
          <div className="w-8 h-8 bg-wasteland-700 border border-wasteland-600 flex items-center justify-center">
            <div className="w-4 h-4 bg-wasteland-600 border border-terminal rounded-sm animate-pulse"></div>
          </div>
          <div className="flex flex-col">
            <span className="text-base text-terminal tracking-widest uppercase opacity-60">System Status: Optimal</span>
            <span className="text-xs font-bold text-text-light tracking-wider uppercase">Wasteland_Director // v4.2.0</span>
          </div>
        </div>
        <div className="flex gap-8 items-center">
          <div className="hidden sm:flex gap-4 text-base">
            <div className="flex flex-col items-end">
              <span className="opacity-50">RESOLUTION</span>
              <span className="text-text-light">4K_ULTRAWIDE</span>
            </div>
            <div className="flex flex-col items-end">
              <span className="opacity-50">MEM_USAGE</span>
              <span className="text-text-light">14.2 GB / 64 GB</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col w-full relative z-10 overflow-hidden">
        <AnimatePresence mode="wait">
          {!project ? (
            <motion.div
              key="wizard"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.4 }}
              className="h-full flex items-center justify-center py-20"
            >
              <PromptWizard onGenerate={setProject} isLoading={isLoading} setIsLoading={setIsLoading} />
            </motion.div>
          ) : (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6 }}
            >
              <ProjectDashboard project={project} onReset={() => setProject(null)} onUpdate={setProject} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
