import React, { useState } from 'react';
import { motion } from 'motion/react';
import { generateCinematicProject, CinematicProject } from '../lib/gemini';
import { Terminal, Hexagon, Zap, Cpu, MapPin } from 'lucide-react';
import { ProgressBar } from './ProgressBar';

interface Props {
  onGenerate: (project: CinematicProject) => void;
  isLoading: boolean;
  setIsLoading: (val: boolean) => void;
}

const PRESETS = [
  "A female vault dweller exploring an abandoned Arctic military base",
  "Rogue androids attempting to cross the radioactive salt flats",
  "A lone scavenger who discovers a bunker full of frozen pre-war scientists",
  "A convoy of scavengers escaping a mega-city before the acid storms hit"
];

export default function PromptWizard({ onGenerate, isLoading, setIsLoading }: Props) {
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const project = await generateCinematicProject(prompt);
      onGenerate(project);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "An unknown error occurred while generating.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-xl bg-wasteland-800 rust-panel border border-wasteland-700 p-6 flex flex-col items-stretch text-lg">
      <div className="flex flex-col mb-4 bg-wasteland-750 p-4 border border-wasteland-700 border-l-2 border-l-terminal">
        <div className="flex items-center justify-between mb-2">
           <span className="text-terminal uppercase tracking-widest text-sm">AI Project Initiation</span>
           <span className="text-sm text-text-light opacity-40">AWAITING_INPUT</span>
        </div>
        <h2 className="text-text-light font-bold text-sm tracking-wider uppercase">
          Define Coordinates
        </h2>
      </div>
      
      <p className="text-text-dim text-base mb-4 leading-relaxed">
        Input the seed concept for your post-apocalyptic film. The simulation engine will extrapolate full cinematic coverage.
      </p>

      <div className="mb-4">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="e.g. A lone scavenger finds a pre-war bunker in the Arctic wastes, only to realize the radio transmission she followed was a lure..."
          className="w-full h-32 bg-black border border-wasteland-700 text-text-light p-3 resize-none outline-none focus:border-terminal"
          disabled={isLoading}
        />
        <div className="flex justify-end mt-1 text-sm text-text-dim uppercase opacity-60">
          {prompt.length} / 500 CHARACTERS
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-900/20 border border-red-500/50 text-red-400 text-base">
          ERR_CRITICAL: {error}
        </div>
      )}

      {isLoading && <div className="mb-4"><ProgressBar isActive={isLoading} text="SYNTHESIZING LORE..." /></div>}

      <button
        onClick={handleGenerate}
        disabled={isLoading || !prompt.trim()}
        className="w-full bg-wasteland-600 border border-terminal hover:bg-white text-text-light hover:text-black transition-colors font-bold uppercase tracking-tighter text-base py-3 flex items-center justify-center gap-2 border border-[#FF6A33] disabled:opacity-50 disabled:cursor-not-allowed mb-6"
      >
        {isLoading ? (
          <>
            <Zap className="w-4 h-4 animate-pulse" />
            SYNTHESIZING LORE...
          </>
        ) : (
          "INITIALIZE RENDERING // EXECUTE"
        )}
      </button>

      <div className="border-t border-wasteland-700 pt-4">
        <span className="text-sm uppercase opacity-40 block mb-2">Pre-Loaded Scenarios</span>
        <div className="space-y-1">
          {PRESETS.map((preset, idx) => (
            <button
              key={idx}
              onClick={() => setPrompt(preset)}
              disabled={isLoading}
              className="w-full text-left p-2 bg-wasteland-900 border border-wasteland-700 text-text-light text-base hover:border-terminal hover:text-terminal transition-colors truncate"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
