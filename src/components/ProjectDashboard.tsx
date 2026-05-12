import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  CinematicProject,
  generateSceneImage,
  suggestSoundtrackDetails,
  generateNextScene,
} from "../lib/gemini";
import {
  Film,
  Users,
  Music,
  Image as ImageIcon,
  Map as MapIcon,
  ChevronRight,
  Play,
  RotateCcw,
  Video,
  Loader2,
  Globe,
  Cpu,
  AlertCircle,
  Eye,
  Activity,
  Check,
  Download,
  Swords,
  Battery,
  Droplet,
  Crosshair,
  ShieldAlert,
  Camera,
  AlertTriangle,
} from "lucide-react";
import { ProgressBar } from "./ProgressBar";

interface Props {
  project: CinematicProject;
  onReset: () => void;
  onUpdate?: (project: CinematicProject) => void;
}

type TabId =
  | "overview"
  | "world"
  | "characters"
  | "scenes"
  | "soundtrack"
  | "visuals"
  | "director"
  | "pipeline";

export default function ProjectDashboard({
  project,
  onReset,
  onUpdate,
}: Props) {
  const [activeTab, setActiveTab] = useState<TabId>("overview");

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    {
      id: "overview",
      label: "Briefing",
      icon: <MapIcon className="w-4 h-4" />,
    },
    { id: "world", label: "Global State", icon: <Globe className="w-4 h-4" /> },
    {
      id: "characters",
      label: "Entities",
      icon: <Users className="w-4 h-4" />,
    },
    { id: "scenes", label: "Timeline", icon: <Film className="w-4 h-4" /> },
    {
      id: "soundtrack",
      label: "Audio Engine",
      icon: <Music className="w-4 h-4" />,
    },
    {
      id: "visuals",
      label: "Cinematography",
      icon: <ImageIcon className="w-4 h-4" />,
    },
    {
      id: "director",
      label: "AI Director",
      icon: <Video className="w-4 h-4" />,
    },
    {
      id: "pipeline",
      label: "Export Pipeline",
      icon: <Cpu className="w-4 h-4" />,
    },
  ];

  return (
    <div className="flex w-full h-full text-lg bg-wasteland-950 rust-panel">
      {/* Sidebar Navigation */}
      <nav className="w-64 border-r border-wasteland-700 bg-wasteland-800 flex flex-col shrink-0 h-full">
        <div className="p-3 border-b border-wasteland-700 bg-wasteland-750">
          <span className="text-terminal uppercase tracking-widest text-sm">
            Active Project
          </span>
          <p className="font-bold text-text-light uppercase text-xs mt-1 truncate">
            {project.logline.substring(0, 30)}...
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-3 w-full text-left p-2 uppercase text-base tracking-widest transition-all border-l-2 ${
                activeTab === tab.id
                  ? "bg-wasteland-700 text-text-light border-terminal"
                  : "bg-transparent border-transparent text-text-dim hover:bg-wasteland-900/50 hover:text-text-light"
              }`}
            >
              {tab.icon}
              <span className="flex-1">{tab.label}</span>
              {activeTab === tab.id && (
                <ChevronRight className="w-3 h-3 text-terminal" />
              )}
            </button>
          ))}
        </div>

        <div className="p-3 bg-wasteland-900 border-t border-wasteland-700">
          <button
            onClick={onReset}
            className="flex items-center gap-2 p-2 w-full text-sm text-text-dim hover:text-terminal transition-colors uppercase border border-transparent hover:border-wasteland-700 hover:bg-wasteland-800"
          >
            <RotateCcw className="w-3 h-3" />
            Purge Project & Restart
          </button>
        </div>
      </nav>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative overflow-hidden bg-wasteland-950">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex-1 overflow-y-auto p-6"
          >
            {activeTab === "overview" && <OverviewTab project={project} />}
            {activeTab === "characters" && (
              <CharactersTab
                characters={project.characters}
                onUpdateCharacter={(index, char) => {
                  if (onUpdate) {
                    const newChars = [...project.characters];
                    newChars[index] = char;
                    onUpdate({ ...project, characters: newChars });
                  }
                }}
              />
            )}
            {activeTab === "scenes" && (
              <ScenesTab
                project={project}
                onUpdateScene={(index, scene) => {
                  if (onUpdate) {
                    const newScenes = [...project.scenes];
                    newScenes[index] = scene;
                    onUpdate({ ...project, scenes: newScenes });
                  }
                }}
                onAddScene={(scene) => {
                  if (onUpdate) {
                    onUpdate({
                      ...project,
                      scenes: [...project.scenes, scene],
                    });
                  }
                }}
              />
            )}
            {activeTab === "soundtrack" && (
              <SoundtrackTab
                soundtrack={project.soundtrack}
                onUpdate={(updatedSoundtrack) => {
                  if (onUpdate) {
                    onUpdate({ ...project, soundtrack: updatedSoundtrack });
                  }
                }}
              />
            )}
            {activeTab === "visuals" && (
              <VisualsTab
                visuals={project.visualStyle}
                onUpdate={(updatedVisuals) => {
                  if (onUpdate) {
                    onUpdate({ ...project, visualStyle: updatedVisuals });
                  }
                }}
              />
            )}
            {activeTab === "world" && <WorldStateTab project={project} />}
            {activeTab === "director" && (
              <DirectorTab
                project={project}
                onUpdate={(updated) => {
                  if (onUpdate) {
                    onUpdate({ ...project, directorStyle: updated });
                  }
                }}
              />
            )}
            {activeTab === "pipeline" && <PipelineTab project={project} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function OverviewTab({ project }: { project: CinematicProject }) {
  return (
    <div className="space-y-6">
      <div className="p-4 border border-wasteland-700 bg-wasteland-800">
        <span className="text-sm text-terminal uppercase tracking-widest mb-2 block">
          Logline
        </span>
        <p className="text-sm italic text-text-light leading-relaxed">
          "{project.logline}"
        </p>
      </div>
      <div className="p-4 border border-wasteland-700 bg-wasteland-800">
        <span className="text-sm text-terminal uppercase tracking-widest mb-2 block">
          Synopsis
        </span>
        <p className="text-xs text-text-dim leading-relaxed">
          {project.synopsis}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-wasteland-950 p-3 border border-wasteland-700">
          <span className="text-sm uppercase opacity-40 block mb-1">
            Detected Tone
          </span>
          <p className="font-bold text-sm text-text-light uppercase">
            {project.tone}
          </p>
        </div>
        <div className="bg-wasteland-950 p-3 border border-wasteland-700">
          <span className="text-sm uppercase opacity-40 block mb-1">
            Entities
          </span>
          <p className="font-bold text-sm text-text-light uppercase">
            {project.characters.length} Registered
          </p>
        </div>
      </div>
    </div>
  );
}

function CharactersTab({
  characters,
  onUpdateCharacter,
}: {
  characters: CinematicProject["characters"];
  onUpdateCharacter?: (
    index: number,
    updatedChar: CinematicProject["characters"][0],
  ) => void;
}) {
  return (
    <div className="space-y-4">
      <span className="text-base uppercase text-text-light tracking-[0.2em] mb-4 block border-b border-wasteland-700 pb-2">
        Identified Entities
      </span>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {characters.map((char, i) => (
          <CharacterCard
            key={i}
            character={char}
            onSave={(updatedChar) => {
              if (onUpdateCharacter) onUpdateCharacter(i, updatedChar);
            }}
          />
        ))}
      </div>
    </div>
  );
}

function CharacterCard({
  character,
  onSave,
}: {
  character: CinematicProject["characters"][0];
  onSave?: (char: CinematicProject["characters"][0]) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedChar, setEditedChar] = useState(character);

  const handleSave = () => {
    if (onSave) onSave(editedChar);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedChar(character);
    setIsEditing(false);
  };

  return (
    <div className="bg-wasteland-800 border border-wasteland-700 p-4 hover:border-rust transition-colors relative">
      <div className="absolute top-4 right-4 z-10 flex gap-2">
        {isEditing ? (
          <>
            <button
              onClick={handleSave}
              className="bg-terminal text-black px-3 py-1 text-sm uppercase font-bold tracking-widest hover:bg-white transition-colors"
            >
              Save
            </button>
            <button
              onClick={handleCancel}
              className="bg-wasteland-700 text-text-light px-3 py-1 text-sm uppercase font-bold tracking-widest hover:bg-wasteland-600 transition-colors"
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            onClick={() => setIsEditing(true)}
            className="bg-wasteland-700 text-text-dim px-3 py-1 text-sm uppercase font-bold tracking-widest hover:text-text-light hover:bg-wasteland-600 transition-colors"
          >
            Edit
          </button>
        )}
      </div>

      <div className="flex justify-between items-start mb-3 pb-2 border-b border-wasteland-700">
        <div className="w-full pr-24">
          {isEditing ? (
            <input
              type="text"
              value={editedChar.name}
              onChange={(e) =>
                setEditedChar({ ...editedChar, name: e.target.value })
              }
              className="font-bold text-sm uppercase text-text-light bg-black border border-wasteland-700 p-1 w-full outline-none focus:border-terminal"
              placeholder="Name"
            />
          ) : (
            <h4 className="font-bold text-sm uppercase text-text-light">
              {character.name}
            </h4>
          )}

          <div className="text-sm text-terminal uppercase tracking-widest mt-1 flex gap-2 items-center">
            {isEditing ? (
              <>
                <input
                  type="text"
                  value={editedChar.role}
                  onChange={(e) =>
                    setEditedChar({ ...editedChar, role: e.target.value })
                  }
                  className="bg-black border border-wasteland-700 p-1 outline-none focus:border-terminal flex-1"
                  placeholder="Role"
                />
                <span>//</span>
                <input
                  type="text"
                  value={editedChar.faction}
                  onChange={(e) =>
                    setEditedChar({ ...editedChar, faction: e.target.value })
                  }
                  className="bg-black border border-wasteland-700 p-1 outline-none focus:border-terminal flex-1"
                  placeholder="Faction"
                />
              </>
            ) : (
              <span>
                {character.role} // {character.faction}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="space-y-2 text-base">
        <div className="flex gap-2 items-start">
          <strong className="text-text-dim uppercase w-20 shrink-0 mt-1">
            Appearance:
          </strong>
          {isEditing ? (
            <textarea
              value={editedChar.appearance}
              onChange={(e) =>
                setEditedChar({ ...editedChar, appearance: e.target.value })
              }
              className="text-text-light bg-black border border-wasteland-700 p-1 w-full min-h-[40px] resize-none outline-none focus:border-terminal"
            />
          ) : (
            <span className="text-text-light mt-1">{character.appearance}</span>
          )}
        </div>
        <div className="flex gap-2 items-start">
          <strong className="text-text-dim uppercase w-20 shrink-0 mt-1">
            Gear:
          </strong>
          {isEditing ? (
            <textarea
              value={editedChar.gear}
              onChange={(e) =>
                setEditedChar({ ...editedChar, gear: e.target.value })
              }
              className="text-text-light bg-black border border-wasteland-700 p-1 w-full min-h-[40px] resize-none outline-none focus:border-terminal"
            />
          ) : (
            <span className="text-text-light mt-1">{character.gear}</span>
          )}
        </div>

        {isEditing ? (
          <div className="mt-2 text-text-dim italic">
            <strong className="text-text-dim uppercase not-italic block mb-1">
              Backstory:
            </strong>
            <textarea
              value={editedChar.backstory}
              onChange={(e) =>
                setEditedChar({ ...editedChar, backstory: e.target.value })
              }
              className="bg-black border border-wasteland-700 p-2 w-full min-h-[60px] resize-none outline-none focus:border-terminal"
            />
          </div>
        ) : (
          <p className="mt-2 text-text-dim italic p-2 bg-black border border-wasteland-700">
            "{character.backstory}"
          </p>
        )}

        {/* Advanced Metrics */}
        {character.metrics && (
          <div className="mt-4 pt-4 border-t border-wasteland-700">
            <span className="text-sm uppercase tracking-widest text-text-dim block mb-2">
              Simulated Metrics
            </span>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-black border border-wasteland-700 p-2">
                <span className="text-xs uppercase text-wasteland-400 block">
                  Health
                </span>
                <div className="w-full bg-wasteland-800 h-1 mt-1">
                  <div
                    className="bg-wasteland-600 border border-terminal h-full"
                    style={{ width: `${character.metrics.health}%` }}
                  ></div>
                </div>
              </div>
              <div className="bg-black border border-wasteland-700 p-2">
                <span className="text-xs uppercase text-wasteland-400 block">
                  Morale
                </span>
                <div className="w-full bg-wasteland-800 h-1 mt-1">
                  <div
                    className="bg-blue-500 h-full"
                    style={{ width: `${character.metrics.morale}%` }}
                  ></div>
                </div>
              </div>
              <div className="bg-black border border-wasteland-700 p-2">
                <span className="text-xs uppercase text-wasteland-400 block">
                  Radiation
                </span>
                <div className="w-full bg-wasteland-800 h-1 mt-1">
                  <div
                    className="bg-terminal h-full"
                    style={{ width: `${character.metrics.radiation}%` }}
                  ></div>
                </div>
              </div>
            </div>

            {character.memories && character.memories.length > 0 && (
              <div className="mt-3">
                <span className="text-sm uppercase tracking-widest text-text-dim block mb-1">
                  Key Memories & Trauma
                </span>
                <ul className="space-y-1">
                  {character.memories.map((mem, i) => (
                    <li
                      key={i}
                      className="text-sm text-wasteland-300 before:content-['>'] before:text-terminal before:mr-1 before:opacity-50"
                    >
                      {mem}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ScenesTab({
  project,
  onUpdateScene,
  onAddScene,
}: {
  project: CinematicProject;
  onUpdateScene?: (
    index: number,
    updatedScene: CinematicProject["scenes"][0],
  ) => void;
  onAddScene?: (scene: CinematicProject["scenes"][0]) => void;
}) {
  const [isGenerating, setIsGenerating] = useState(false);
  const scenes = project.scenes;

  const handleGenerateNextScene = async () => {
    setIsGenerating(true);
    try {
      const newScene = await generateNextScene(project);
      if (onAddScene) onAddScene(newScene);
    } catch (err) {
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-wasteland-700 pb-2">
        <span className="text-base uppercase text-text-light tracking-[0.2em]">
          Cinematic Timeline
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={handleGenerateNextScene}
            disabled={isGenerating}
            className="text-sm border border-wasteland-700 text-terminal hover:bg-wasteland-900 px-2 py-0.5 font-bold uppercase tracking-widest disabled:opacity-50 flex items-center gap-1 transition-colors"
          >
            {isGenerating ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <RotateCcw className="w-3 h-3" />
            )}
            Generate Next Scene
          </button>
          <span className="text-sm bg-wasteland-600 border border-terminal text-text-light px-2 py-0.5 font-bold uppercase">
            {scenes.length} SCENES
          </span>
        </div>
      </div>

      <ProgressBar
        isActive={isGenerating}
        text="EXTRAPOLATING NEXT SEQUENCE..."
      />

      <div className="space-y-4">
        {scenes.map((scene, i) => (
          <SceneCard
            key={i}
            scene={scene}
            onSave={(updatedScene) => {
              if (onUpdateScene) {
                onUpdateScene(i, updatedScene);
              }
            }}
          />
        ))}
      </div>
    </div>
  );
}

function SceneCard({
  scene,
  onSave,
}: {
  scene: CinematicProject["scenes"][0];
  onSave?: (scene: CinematicProject["scenes"][0]) => void;
}) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isVideoGenerating, setIsVideoGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editedScene, setEditedScene] = useState(scene);

  const generateImage = async () => {
    setIsGenerating(true);
    setError(null);
    try {
      const url = await generateSceneImage(scene.cinematicPrompt);
      setImageUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsGenerating(false);
    }
  };

  const generateVideo = async () => {
    setIsVideoGenerating(true);
    setVideoError(null);
    try {
      const response = await fetch("/api/generate-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: scene.cinematicPrompt }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Generation failed");
      setVideoUrl(data.videoUrl);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsVideoGenerating(false);
    }
  };

  useEffect(() => {
    let active = true;
    const fetchImage = async () => {
      setIsGenerating(true);
      setError(null);
      try {
        const url = await generateSceneImage(scene.cinematicPrompt);
        if (active) setImageUrl(url);
      } catch (err) {
        if (active)
          setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        if (active) setIsGenerating(false);
      }
    };
    fetchImage();
    return () => {
      active = false;
    };
  }, [scene.cinematicPrompt]);

  const handleSave = () => {
    if (onSave) onSave(editedScene);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedScene(scene);
    setIsEditing(false);
  };

  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center gap-1 shrink-0">
        <div className="w-8 h-8 bg-wasteland-700 border border-terminal text-terminal flex items-center justify-center text-xs font-bold font-mono">
          {scene.sceneNumber.toString().padStart(2, "0")}
        </div>
        <div className="flex-1 w-px bg-wasteland-700"></div>
      </div>

      <div className="flex-1 bg-wasteland-800 border border-wasteland-700 p-4 mb-4 relative">
        <div className="absolute top-4 right-4 z-10 flex gap-2">
          {isEditing ? (
            <>
              <button
                onClick={handleSave}
                className="bg-terminal text-black px-3 py-1 text-sm uppercase font-bold tracking-widest hover:bg-white transition-colors"
              >
                Save
              </button>
              <button
                onClick={handleCancel}
                className="bg-wasteland-700 text-text-light px-3 py-1 text-sm uppercase font-bold tracking-widest hover:bg-wasteland-600 transition-colors"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              onClick={() => setIsEditing(true)}
              className="bg-wasteland-700 text-text-dim px-3 py-1 text-sm uppercase font-bold tracking-widest hover:text-text-light hover:bg-wasteland-600 transition-colors"
            >
              Edit
            </button>
          )}
        </div>

        {/* Render Image Component */}
        <div className="w-full aspect-video bg-black border border-wasteland-700 mb-4 relative overflow-hidden group">
          {videoUrl ? (
            <video
              src={videoUrl}
              autoPlay
              loop
              controls
              className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
            />
          ) : imageUrl ? (
            <img
              src={imageUrl}
              alt={scene.location}
              className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
            />
          ) : null}

          {(isGenerating || isVideoGenerating) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-wasteland-900/80 px-8 z-10">
              <ProgressBar
                isActive={true}
                text={
                  isVideoGenerating
                    ? "SYNTHESIZING VIDEO..."
                    : "RENDERING VISUAL..."
                }
              />
            </div>
          )}

          {(error || videoError) && !(isGenerating || isVideoGenerating) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-terminal bg-red-900/20 p-4 text-center z-10">
              <AlertTriangle className="w-6 h-6 mb-2" />
              <span className="text-sm uppercase tracking-widest mb-1">
                {videoError
                  ? "VIDEO SYNTHESIS FAILED"
                  : "IMAGE SYNTHESIS FAILED"}
              </span>
              <span className="text-xs opacity-60 break-all">
                {videoError || error}
              </span>
            </div>
          )}

          <div className="absolute bottom-2 left-2 text-xs px-1 bg-black/70 text-text-light uppercase z-20">
            {scene.location}
          </div>
          <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2 z-20">
            <button
              onClick={generateImage}
              disabled={isGenerating || isVideoGenerating}
              className="px-2 py-1 bg-wasteland-900 border border-wasteland-700 text-text-dim text-xs uppercase flex items-center gap-1 hover:text-text-light hover:border-terminal disabled:opacity-50"
            >
              <RotateCcw
                className={`w-3 h-3 ${isGenerating ? "animate-spin" : ""}`}
              />
              Regenerate Image
            </button>
            <button
              onClick={generateVideo}
              disabled={isGenerating || isVideoGenerating}
              className="px-2 py-1 bg-wasteland-900 border border-wasteland-700 text-text-dim text-xs uppercase flex items-center gap-1 hover:text-text-light hover:border-terminal disabled:opacity-50"
            >
              <Video
                className={`w-3 h-3 ${isVideoGenerating ? "animate-pulse" : ""}`}
              />
              Generate Video
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4 mb-3 pb-3 border-b border-wasteland-700 mt-6">
          <div className="flex-1">
            {isEditing ? (
              <input
                type="text"
                value={editedScene.location}
                onChange={(e) =>
                  setEditedScene({ ...editedScene, location: e.target.value })
                }
                className="text-xs text-text-light uppercase font-bold bg-black border border-wasteland-700 p-1 w-full mb-1 outline-none focus:border-terminal"
              />
            ) : (
              <h4 className="text-xs text-text-light uppercase font-bold">
                {scene.location}
              </h4>
            )}
            <div className="flex gap-2 text-sm text-terminal mt-1 uppercase opacity-80">
              {isEditing ? (
                <>
                  <input
                    type="text"
                    value={editedScene.lighting}
                    onChange={(e) =>
                      setEditedScene({
                        ...editedScene,
                        lighting: e.target.value,
                      })
                    }
                    className="bg-black border border-wasteland-700 p-1 text-sm outline-none focus:border-terminal flex-1"
                  />
                  <span>|</span>
                  <input
                    type="text"
                    value={editedScene.weather}
                    onChange={(e) =>
                      setEditedScene({
                        ...editedScene,
                        weather: e.target.value,
                      })
                    }
                    className="bg-black border border-wasteland-700 p-1 text-sm outline-none focus:border-terminal flex-1"
                  />
                </>
              ) : (
                <>
                  <span>{scene.lighting}</span>
                  <span>|</span>
                  <span>{scene.weather}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {isEditing && (
          <div className="mb-4 bg-wasteland-900 border border-wasteland-700 p-3">
            <span className="text-sm uppercase tracking-widest text-text-dim block mb-2">
              Apply Cinematic Element:
            </span>
            <div className="flex flex-wrap gap-2">
              {[
                {
                  name: "Slow-motion combat",
                  action:
                    "Time dilates. Debris is suspended in air. Core combatants engage in high-impact melee/gunplay.",
                  cameraMovement:
                    "Phantom Flex 4k tracking shot, extreme slow-motion panning across the action",
                  emotionalTone: "Visceral, adrenaline-fueled",
                },
                {
                  name: "Intense chase",
                  action:
                    "High-speed pursuit through narrow corridors. Obstacles are narrowly avoided.",
                  cameraMovement:
                    "Frenetic handheld tracking shot closely following the protagonist, rapid whip pans",
                  emotionalTone: "Frantic, breathless, high tension",
                },
                {
                  name: "Dramatic reveal",
                  action:
                    "A pivotal truth or entity is unveiled. Reactions are minimal but highly expressive.",
                  cameraMovement:
                    "Slow push-in on the primary subject, followed by a wide snap-zoom/pull-back",
                  emotionalTone: "Shock, awe, paradigm-shifting",
                },
              ].map((preset) => (
                <button
                  key={preset.name}
                  onClick={() =>
                    setEditedScene({
                      ...editedScene,
                      action: preset.action,
                      cameraMovement: preset.cameraMovement,
                      emotionalTone: preset.emotionalTone,
                    })
                  }
                  className="bg-black border border-wasteland-700 hover:border-terminal hover:text-text-light px-2 py-1 text-xs uppercase tracking-widest text-text-dim transition-colors"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mb-4 space-y-3">
          <div>
            <span className="text-sm uppercase opacity-40 block mb-1">
              Camera Direction
            </span>
            {isEditing ? (
              <textarea
                value={editedScene.cameraMovement}
                onChange={(e) =>
                  setEditedScene({
                    ...editedScene,
                    cameraMovement: e.target.value,
                  })
                }
                className="text-text-dim text-base leading-relaxed bg-black border border-wasteland-700 p-2 w-full min-h-[40px] resize-none outline-none focus:border-terminal"
              />
            ) : (
              <p className="text-text-dim text-base leading-relaxed">
                {scene.cameraMovement}
              </p>
            )}
          </div>
          <div>
            <span className="text-sm uppercase opacity-40 block mb-1">
              Action
            </span>
            {isEditing ? (
              <textarea
                value={editedScene.action}
                onChange={(e) =>
                  setEditedScene({ ...editedScene, action: e.target.value })
                }
                className="text-text-light text-base leading-relaxed bg-black border border-wasteland-700 p-2 w-full min-h-[60px] resize-none outline-none focus:border-terminal"
              />
            ) : (
              <p className="text-text-light text-base leading-relaxed border-l-2 border-terminal pl-2 bg-black/30 p-2">
                {scene.action}
              </p>
            )}
          </div>
          <div>
            <span className="text-sm uppercase opacity-40 block mb-1">
              Emotional Tone
            </span>
            {isEditing ? (
              <input
                type="text"
                value={editedScene.emotionalTone || ""}
                onChange={(e) =>
                  setEditedScene({
                    ...editedScene,
                    emotionalTone: e.target.value,
                  })
                }
                className="text-text-light font-bold uppercase text-base bg-black border border-wasteland-700 p-2 w-full outline-none focus:border-terminal"
              />
            ) : (
              <p className="text-text-light font-bold uppercase text-base">
                {scene.emotionalTone}
              </p>
            )}
          </div>

          {/* Advanced Cinematography and Audio */}
          {scene.cinematography && (
            <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-wasteland-700">
              <div>
                <span className="text-sm uppercase tracking-widest text-text-dim block mb-2">
                  <Video className="w-3 h-3 inline-block mb-0.5 mr-1" /> Shot
                  Composition
                </span>
                <div className="bg-black border border-wasteland-700 p-2 space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="uppercase text-wasteland-400">Type</span>
                    <span className="text-text-light">
                      {scene.cinematography.shotType}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="uppercase text-wasteland-400">Lens</span>
                    <span className="text-terminal">
                      {scene.cinematography.focalLength}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="uppercase text-wasteland-400">Rig</span>
                    <span className="text-text-light">
                      {scene.cinematography.cameraRig}
                    </span>
                  </div>
                </div>
              </div>
              <div>
                <span className="text-sm uppercase tracking-widest text-text-dim block mb-2">
                  <Music className="w-3 h-3 inline-block mb-0.5 mr-1" /> Audio
                  Engine Layers
                </span>
                <div className="bg-black border border-wasteland-700 p-2 space-y-1 text-xs">
                  <p>
                    <span className="uppercase text-wasteland-400 inline-block w-14">
                      Ambience
                    </span>
                    <span className="text-text-light">
                      {scene.audioLayers?.ambience}
                    </span>
                  </p>
                  <p>
                    <span className="uppercase text-wasteland-400 inline-block w-14">
                      Foley
                    </span>
                    <span className="text-text-light">
                      {scene.audioLayers?.foley}
                    </span>
                  </p>
                  <p>
                    <span className="uppercase text-wasteland-400 inline-block w-14">
                      Score
                    </span>
                    <span className="text-terminal">
                      {scene.audioLayers?.score}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {(scene.dialogue.length > 0 || isEditing) && (
          <div className="mb-4 space-y-2">
            <span className="text-sm text-terminal uppercase tracking-widest block border-b border-wasteland-700 pb-1">
              Transcript
            </span>
            <div className="space-y-2 pt-1">
              {isEditing ? (
                <>
                  {editedScene.dialogue.map((dialogue, idx) => (
                    <div
                      key={idx}
                      className="flex gap-2 text-base items-start"
                    >
                      <input
                        type="text"
                        value={dialogue.speaker}
                        onChange={(e) => {
                          const nd = [...editedScene.dialogue];
                          nd[idx].speaker = e.target.value;
                          setEditedScene({ ...editedScene, dialogue: nd });
                        }}
                        className="w-1/4 uppercase bg-black border border-wasteland-700 p-1 text-text-light outline-none focus:border-terminal"
                        placeholder="Speaker"
                      />
                      <input
                        type="text"
                        value={dialogue.line}
                        onChange={(e) => {
                          const nd = [...editedScene.dialogue];
                          nd[idx].line = e.target.value;
                          setEditedScene({ ...editedScene, dialogue: nd });
                        }}
                        className="w-2/4 bg-black border border-wasteland-700 p-1 text-text-dim outline-none focus:border-terminal"
                        placeholder="Line"
                      />
                      <input
                        type="text"
                        value={dialogue.delivery || ""}
                        onChange={(e) => {
                          const nd = [...editedScene.dialogue];
                          nd[idx].delivery = e.target.value;
                          setEditedScene({ ...editedScene, dialogue: nd });
                        }}
                        className="w-1/4 bg-black border border-wasteland-700 p-1 text-text-dim uppercase outline-none focus:border-terminal"
                        placeholder="Delivery (e.g. Whispering)"
                      />
                      <button
                        onClick={() => {
                          const nd = [...editedScene.dialogue];
                          nd.splice(idx, 1);
                          setEditedScene({ ...editedScene, dialogue: nd });
                        }}
                        className="p-1 text-terminal hover:text-text-light shrink-0 bg-wasteland-900 border border-wasteland-700"
                      >
                        X
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() =>
                      setEditedScene({
                        ...editedScene,
                        dialogue: [
                          ...editedScene.dialogue,
                          { speaker: "", line: "", delivery: "" },
                        ],
                      })
                    }
                    className="text-sm uppercase tracking-widest text-text-dim border border-wasteland-700 p-1 px-3 mt-1 hover:text-text-light hover:border-terminal w-max"
                  >
                    Add Dialogue
                  </button>
                </>
              ) : (
                scene.dialogue.map((dialogue, idx) => (
                  <div key={idx} className="text-base">
                    <span className="uppercase text-text-light tracking-wider mr-2 opacity-80">
                      {dialogue.speaker}:
                    </span>
                    <span className="text-text-dim">"{dialogue.line}"</span>
                    {dialogue.delivery && (
                      <span className="text-xs text-text-dim ml-2 opacity-50 uppercase">
                        [{dialogue.delivery}]
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        <div className="mt-4 pt-3 border-t border-wasteland-700">
          <span className="text-sm uppercase text-terminal mb-2 block">
            Cinematic Prompt Engine
          </span>
          {isEditing ? (
            <textarea
              className="w-full h-16 bg-black border border-wasteland-700 p-2 text-sm text-text-dim resize-none outline-none focus:border-terminal"
              value={editedScene.cinematicPrompt}
              onChange={(e) =>
                setEditedScene({
                  ...editedScene,
                  cinematicPrompt: e.target.value,
                })
              }
            />
          ) : (
            <textarea
              readOnly
              className="w-full h-16 bg-black border border-wasteland-700 p-2 text-sm text-text-dim resize-none outline-none focus:border-terminal"
              value={scene.cinematicPrompt}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function SoundtrackTab({
  soundtrack,
  onUpdate,
}: {
  soundtrack: CinematicProject["soundtrack"];
  onUpdate?: (updated: CinematicProject["soundtrack"]) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedSoundtrack, setEditedSoundtrack] = useState(soundtrack);
  const [isGeneratingInst, setIsGeneratingInst] = useState(false);
  const [isGeneratingAmb, setIsGeneratingAmb] = useState(false);

  const handleSave = () => {
    if (onUpdate) onUpdate(editedSoundtrack);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedSoundtrack(soundtrack);
    setIsEditing(false);
  };

  const handleGenerate = async (type: "instruments" | "ambientSounds") => {
    if (type === "instruments") setIsGeneratingInst(true);
    else setIsGeneratingAmb(true);

    try {
      const suggestions = await suggestSoundtrackDetails(
        editedSoundtrack.mainTheme,
        type,
      );
      if (type === "instruments") {
        setEditedSoundtrack({ ...editedSoundtrack, instruments: suggestions });
      } else {
        setEditedSoundtrack({
          ...editedSoundtrack,
          ambientSounds: suggestions,
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      if (type === "instruments") setIsGeneratingInst(false);
      else setIsGeneratingAmb(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-wasteland-700 pb-2 mb-4">
        <span className="text-base uppercase text-text-light tracking-[0.2em] block">
          Audio Mix Profile
        </span>
        <div className="flex gap-2">
          {isEditing ? (
            <>
              <button
                onClick={handleSave}
                className="bg-terminal text-black px-3 py-1 text-sm uppercase font-bold tracking-widest hover:bg-white transition-colors"
              >
                Save
              </button>
              <button
                onClick={handleCancel}
                className="bg-wasteland-700 text-text-light px-3 py-1 text-sm uppercase font-bold tracking-widest hover:bg-wasteland-600 transition-colors"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              onClick={() => setIsEditing(true)}
              className="bg-wasteland-700 text-text-dim px-3 py-1 text-sm uppercase font-bold tracking-widest hover:text-text-light hover:bg-wasteland-600 transition-colors"
            >
              Edit
            </button>
          )}
        </div>
      </div>

      <div className="bg-wasteland-800 border border-wasteland-700 p-4 relative overflow-hidden flex items-center justify-between group">
        <div className="flex-1 mr-4">
          <span className="text-sm uppercase opacity-40 block mb-1">
            Main Theme
          </span>
          {isEditing ? (
            <input
              type="text"
              value={editedSoundtrack.mainTheme}
              onChange={(e) =>
                setEditedSoundtrack({
                  ...editedSoundtrack,
                  mainTheme: e.target.value,
                })
              }
              className="text-sm text-terminal font-bold uppercase relative z-10 bg-black border border-wasteland-700 p-1 w-full outline-none focus:border-terminal"
            />
          ) : (
            <p className="text-sm text-terminal font-bold uppercase relative z-10">
              {soundtrack.mainTheme}
            </p>
          )}
        </div>
        <div className="flex gap-1 h-8 items-end opacity-50 shrink-0">
          <div className="w-2 bg-terminal h-[40%]"></div>
          <div className="w-2 bg-terminal h-[70%]"></div>
          <div className="w-2 bg-terminal h-[30%]"></div>
          <div className="w-2 bg-terminal h-[90%]"></div>
          <div className="w-2 bg-terminal h-[50%]"></div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-wasteland-800 p-4 border border-wasteland-700 relative group">
          <div className="flex justify-between items-center mb-3">
            <span className="text-sm uppercase opacity-40 block">
              Instrumentation
            </span>
            {isEditing && (
              <button
                onClick={() => handleGenerate("instruments")}
                disabled={isGeneratingInst || !editedSoundtrack.mainTheme}
                className="text-xs uppercase tracking-widest px-2 py-0.5 border border-wasteland-700 text-terminal hover:bg-wasteland-700 disabled:opacity-50 flex items-center gap-1"
              >
                {isGeneratingInst ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RotateCcw className="w-3 h-3" />
                )}
                Generate
              </button>
            )}
          </div>
          <ProgressBar
            isActive={isGeneratingInst}
            text="SYNTHESIZING INSTRUMENTS..."
          />
          <ul className="space-y-2 mt-2">
            {isEditing ? (
              <>
                {editedSoundtrack.instruments.map((item, i) => (
                  <li key={i} className="flex gap-2 items-center">
                    <span className="text-terminal opacity-50">{">"}</span>
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => {
                        const ni = [...editedSoundtrack.instruments];
                        ni[i] = e.target.value;
                        setEditedSoundtrack({
                          ...editedSoundtrack,
                          instruments: ni,
                        });
                      }}
                      className="bg-black border border-wasteland-700 p-1 text-base text-text-light outline-none focus:border-terminal flex-1"
                    />
                    <button
                      onClick={() => {
                        const ni = [...editedSoundtrack.instruments];
                        ni.splice(i, 1);
                        setEditedSoundtrack({
                          ...editedSoundtrack,
                          instruments: ni,
                        });
                      }}
                      className="text-terminal hover:text-text-light px-1 text-xs"
                    >
                      ×
                    </button>
                  </li>
                ))}
                <button
                  onClick={() =>
                    setEditedSoundtrack({
                      ...editedSoundtrack,
                      instruments: [...editedSoundtrack.instruments, ""],
                    })
                  }
                  className="text-sm uppercase tracking-widest text-text-dim border border-wasteland-700 p-1 px-3 mt-2 hover:text-text-light hover:border-terminal block w-full text-center"
                >
                  + Add Instrument
                </button>
              </>
            ) : (
              soundtrack.instruments.map((item, i) => (
                <li
                  key={i}
                  className="text-base text-text-light flex items-center gap-2 before:content-['>'] before:text-terminal before:opacity-50"
                >
                  {item}
                </li>
              ))
            )}
          </ul>
        </div>
        <div className="bg-wasteland-800 p-4 border border-wasteland-700 relative group">
          <div className="flex justify-between items-center mb-3">
            <span className="text-sm uppercase opacity-40 block">
              Ambient Foley
            </span>
            {isEditing && (
              <button
                onClick={() => handleGenerate("ambientSounds")}
                disabled={isGeneratingAmb || !editedSoundtrack.mainTheme}
                className="text-xs uppercase tracking-widest px-2 py-0.5 border border-wasteland-700 text-terminal hover:bg-wasteland-700 disabled:opacity-50 flex items-center gap-1"
              >
                {isGeneratingAmb ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RotateCcw className="w-3 h-3" />
                )}
                Generate
              </button>
            )}
          </div>
          <ProgressBar
            isActive={isGeneratingAmb}
            text="SYNTHESIZING AMBIENCE..."
          />
          <ul className="space-y-2 mt-2">
            {isEditing ? (
              <>
                {editedSoundtrack.ambientSounds.map((item, i) => (
                  <li key={i} className="flex gap-2 items-center">
                    <span className="text-terminal opacity-50">{">"}</span>
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => {
                        const ni = [...editedSoundtrack.ambientSounds];
                        ni[i] = e.target.value;
                        setEditedSoundtrack({
                          ...editedSoundtrack,
                          ambientSounds: ni,
                        });
                      }}
                      className="bg-black border border-wasteland-700 p-1 text-base text-text-light outline-none focus:border-terminal flex-1"
                    />
                    <button
                      onClick={() => {
                        const ni = [...editedSoundtrack.ambientSounds];
                        ni.splice(i, 1);
                        setEditedSoundtrack({
                          ...editedSoundtrack,
                          ambientSounds: ni,
                        });
                      }}
                      className="text-terminal hover:text-text-light px-1 text-xs"
                    >
                      ×
                    </button>
                  </li>
                ))}
                <button
                  onClick={() =>
                    setEditedSoundtrack({
                      ...editedSoundtrack,
                      ambientSounds: [...editedSoundtrack.ambientSounds, ""],
                    })
                  }
                  className="text-sm uppercase tracking-widest text-text-dim border border-wasteland-700 p-1 px-3 mt-2 hover:text-text-light hover:border-terminal block w-full text-center"
                >
                  + Add Sound
                </button>
              </>
            ) : (
              soundtrack.ambientSounds.map((item, i) => (
                <li
                  key={i}
                  className="text-base text-text-light flex items-center gap-2 before:content-['>'] before:text-terminal before:opacity-50"
                >
                  {item}
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}

function VisualsTab({
  visuals,
  onUpdate,
}: {
  visuals: CinematicProject["visualStyle"];
  onUpdate?: (updated: CinematicProject["visualStyle"]) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedVisuals, setEditedVisuals] = useState(visuals);

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const VISUAL_PRESETS = [
    {
      name: "Bleak & Desaturated",
      grading:
        "High contrast, heavily desaturated. Crushed blacks, cool midtones.",
      filmGrain: "Heavy 16mm grain, noticeable scratches.",
      lens: "Wide angle, sharp center, distorted edges.",
      keyColors: ["#1a1a1a", "#4a4e59", "#7c838a", "#b5bcc2"],
    },
    {
      name: "Vibrant & Grimy",
      grading:
        "Neon overtones, high saturation in midtones. Deep black shadows.",
      filmGrain: "Clean digital noise, chromatic aberration on edges.",
      lens: "Anamorphic primes, horizontal lens flares.",
      keyColors: ["#090a0f", "#b62b4c", "#e847ae", "#3de1ec"],
    },
    {
      name: "Retro Sci-Fi",
      grading:
        "Washed out highlights, sepia or cyan tinted shadows. Halation on bright lights.",
      filmGrain: "Soft 35mm grain, slight gate weave.",
      lens: "Vintage spherical lenses, soft focus.",
      keyColors: ["#1e1411", "#4f3621", "#bd6328", "#e3a85b"],
    },
  ];

  const handleSave = () => {
    if (onUpdate) onUpdate(editedVisuals);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedVisuals(visuals);
    setIsEditing(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-wasteland-700 pb-2 mb-4">
        <span className="text-base uppercase text-text-light tracking-[0.2em] block">
          Visual Processing Overrides
        </span>
        <div className="flex gap-2">
          {isEditing ? (
            <>
              <button
                onClick={handleSave}
                className="bg-terminal text-black px-3 py-1 text-sm uppercase font-bold tracking-widest hover:bg-white transition-colors"
              >
                Save
              </button>
              <button
                onClick={handleCancel}
                className="bg-wasteland-700 text-text-light px-3 py-1 text-sm uppercase font-bold tracking-widest hover:bg-wasteland-600 transition-colors"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              onClick={() => setIsEditing(true)}
              className="bg-wasteland-700 text-text-dim px-3 py-1 text-sm uppercase font-bold tracking-widest hover:text-text-light hover:bg-wasteland-600 transition-colors"
            >
              Edit
            </button>
          )}
        </div>
      </div>

      {isEditing && (
        <div className="mb-6 bg-wasteland-900 border border-wasteland-700 p-3">
          <span className="text-sm uppercase tracking-widest text-text-dim block mb-2">
            Apply Style Preset:
          </span>
          <div className="flex flex-wrap gap-2">
            {VISUAL_PRESETS.map((preset) => (
              <button
                key={preset.name}
                onClick={() =>
                  setEditedVisuals({
                    grading: preset.grading,
                    filmGrain: preset.filmGrain,
                    lens: preset.lens,
                    keyColors: [...preset.keyColors],
                  })
                }
                className="bg-black border border-wasteland-700 hover:border-terminal hover:text-text-light px-3 py-1.5 text-sm uppercase tracking-widest text-text-dim transition-colors"
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-wasteland-800 border border-wasteland-700 p-4">
          <span className="text-sm uppercase opacity-40 block mb-2">
            Color Grading
          </span>
          {isEditing ? (
            <textarea
              value={editedVisuals.grading}
              onChange={(e) =>
                setEditedVisuals({ ...editedVisuals, grading: e.target.value })
              }
              className="text-text-light text-base bg-black border border-wasteland-700 p-2 w-full min-h-[60px] resize-none outline-none focus:border-terminal"
            />
          ) : (
            <p className="text-text-light text-base">{visuals.grading}</p>
          )}
        </div>
        <div className="bg-wasteland-800 border border-wasteland-700 p-4">
          <span className="text-sm uppercase opacity-40 block mb-2">
            Film Stock / Grain
          </span>
          {isEditing ? (
            <textarea
              value={editedVisuals.filmGrain}
              onChange={(e) =>
                setEditedVisuals({
                  ...editedVisuals,
                  filmGrain: e.target.value,
                })
              }
              className="text-text-light text-base bg-black border border-wasteland-700 p-2 w-full min-h-[60px] resize-none outline-none focus:border-terminal"
            />
          ) : (
            <p className="text-text-light text-base">{visuals.filmGrain}</p>
          )}
        </div>
        <div className="bg-wasteland-800 border border-wasteland-700 p-4">
          <span className="text-sm uppercase opacity-40 block mb-2">
            Lens & Camera
          </span>
          {isEditing ? (
            <textarea
              value={editedVisuals.lens}
              onChange={(e) =>
                setEditedVisuals({ ...editedVisuals, lens: e.target.value })
              }
              className="text-text-light text-base bg-black border border-wasteland-700 p-2 w-full min-h-[60px] resize-none outline-none focus:border-terminal"
            />
          ) : (
            <p className="text-text-light text-base">{visuals.lens}</p>
          )}
        </div>
      </div>

      <div className="bg-wasteland-800 border border-wasteland-700 p-4">
        <span className="text-sm uppercase opacity-40 block mb-4">
          Key Palette
        </span>
        <div className="flex flex-wrap gap-2">
          {isEditing ? (
            <>
              {editedVisuals.keyColors.map((color, i) => (
                <div
                  key={i}
                  className="w-24 bg-black border border-wasteland-700 p-2 flex flex-col items-center gap-2 relative"
                >
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => {
                      const nc = [...editedVisuals.keyColors];
                      nc[i] = e.target.value;
                      setEditedVisuals({ ...editedVisuals, keyColors: nc });
                    }}
                    className="w-full h-8 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={color}
                    onChange={(e) => {
                      const nc = [...editedVisuals.keyColors];
                      nc[i] = e.target.value;
                      setEditedVisuals({ ...editedVisuals, keyColors: nc });
                    }}
                    className="text-sm uppercase text-text-dim bg-transparent border-b border-wasteland-700 w-full text-center outline-none focus:border-terminal"
                  />
                  <button
                    onClick={() => {
                      const nc = [...editedVisuals.keyColors];
                      nc.splice(i, 1);
                      setEditedVisuals({ ...editedVisuals, keyColors: nc });
                    }}
                    className="absolute -top-2 -right-2 bg-wasteland-900 border border-wasteland-700 text-terminal hover:text-text-light w-4 h-4 text-xs flex items-center justify-center"
                  >
                    ×
                  </button>
                </div>
              ))}
              <div
                className="w-24 bg-wasteland-900 border border-dashed border-wasteland-700 p-2 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-terminal"
                onClick={() =>
                  setEditedVisuals({
                    ...editedVisuals,
                    keyColors: [...editedVisuals.keyColors, "#ffffff"],
                  })
                }
              >
                <span className="text-xl text-text-dim">+</span>
                <span className="text-xs uppercase tracking-widest text-text-dim">
                  Add Color
                </span>
              </div>
            </>
          ) : (
            visuals.keyColors.map((color, i) => (
              <div
                key={i}
                className="w-24 bg-black border border-wasteland-700 p-2 flex flex-col items-center gap-2"
              >
                <div
                  className="w-full h-8"
                  style={{ backgroundColor: color }}
                />
                <span className="text-sm uppercase text-text-dim">
                  {color}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="bg-wasteland-800 border border-wasteland-700 p-4 relative overflow-hidden mt-6">
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm uppercase opacity-40 block">
            Style Test Output
          </span>
          <button
            onClick={async () => {
              setIsGenerating(true);
              setError(null);
              try {
                const prompt = `A cinematic establishing test shot confirming this visual style: Grading: ${visuals.grading}. Film Grain: ${visuals.filmGrain}. Lens: ${visuals.lens}. Dominant colors: ${visuals.keyColors.join(", ")}. Extremely high quality, beautiful composition.`;
                const url = await generateSceneImage(prompt);
                setImageUrl(url);
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message
                    : "Image generation failed. Please check your connection and frequency limits and try again.",
                );
              } finally {
                setIsGenerating(false);
              }
            }}
            disabled={isGenerating}
            className="flex items-center gap-2 bg-terminal text-black px-3 py-1 text-sm uppercase font-bold tracking-widest hover:bg-white transition-colors disabled:opacity-50"
          >
            <Camera className="w-3 h-3" />
            {isGenerating ? "Processing..." : "Generate Preview"}
          </button>
        </div>

        {isGenerating && (
          <ProgressBar isActive={true} text="RENDERING ONSCREEN PREVIEW..." />
        )}

        {error && (
          <div className="mb-4 bg-wasteland-600 border border-terminal/20 border border-rust text-terminal p-3 text-base flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <div className="leading-relaxed">
              <strong className="block mb-1">Preview Generation Failed</strong>
              {error}
            </div>
          </div>
        )}

        <div className="w-full aspect-video bg-black border border-wasteland-700 relative group flex items-center justify-center overflow-hidden">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt="Style Preview"
              className="w-full h-full object-cover opacity-90 hover:opacity-100 transition-opacity"
            />
          ) : (
            <div className="text-base text-wasteland-600 uppercase tracking-widest text-center flex flex-col items-center gap-2">
              <ImageIcon className="w-6 h-6 opacity-50" />
              No Test Shot Rendered Yet
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function WorldStateTab({ project }: { project: CinematicProject }) {
  if (!project.worldState) {
    return (
      <div className="text-text-light text-xs opacity-50 p-4">
        World state simulation not active in this iteration.
      </div>
    );
  }

  const getHash = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return hash;
  };

  const mapNodes = project.worldState.locations.map((loc) => {
    return {
      ...loc,
      x: 15 + (Math.abs(getHash(loc.name + "x")) % 70),
      y: 15 + (Math.abs(getHash(loc.name + "y")) % 70),
    };
  });

  // Extract all world state changes from scenes to create a timeline
  const timelineEvents = project.scenes.flatMap(
    (scene) =>
      scene.worldStateChanges?.map((change) => ({
        sceneNumber: scene.sceneNumber,
        change,
      })) || [],
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end border-b border-wasteland-700 pb-2 mb-4">
        <span className="text-base uppercase text-text-light tracking-[0.2em] block">
          Global Simulation Data
        </span>

        {project.worldState.globalSupplies && (
          <div className="flex gap-4">
            <div className="flex flex-col items-end">
              <span className="text-xs uppercase tracking-widest text-wasteland-400 mb-1 flex items-center gap-1">
                <Droplet className="w-3 h-3 text-blue-500" /> Water
              </span>
              <span className="text-base font-bold text-text-light">
                {project.worldState.globalSupplies.water}%
              </span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-xs uppercase tracking-widest text-wasteland-400 mb-1 flex items-center gap-1">
                <Battery className="w-3 h-3 text-orange-500" /> Fuel
              </span>
              <span className="text-base font-bold text-text-light">
                {project.worldState.globalSupplies.fuel}%
              </span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-xs uppercase tracking-widest text-wasteland-400 mb-1 flex items-center gap-1">
                <Crosshair className="w-3 h-3 text-terminal" /> Ammo
              </span>
              <span className="text-base font-bold text-text-light">
                {project.worldState.globalSupplies.ammo}%
              </span>
            </div>
          </div>
        )}
      </div>

      {project.worldState.wars && project.worldState.wars.length > 0 && (
        <div className="bg-wasteland-600 border border-terminal/10 border border-rust/30 p-3 mb-6">
          <h3 className="text-sm uppercase text-terminal mb-2 tracking-widest flex items-center gap-2">
            <ShieldAlert className="w-3 h-3" /> Active Theatres of War
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {project.worldState.wars.map((war, i) => (
              <div key={i} className="bg-black border border-rust/50 p-2">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-text-light text-base font-bold uppercase">
                    {war.combatants.join(" vs ")}
                  </span>
                  <span className="text-xs text-terminal uppercase">
                    {war.status}
                  </span>
                </div>
                <div className="w-full bg-wasteland-900 h-1 mt-2">
                  <div
                    className="bg-wasteland-600 border border-terminal h-full transition-all"
                    style={{ width: `${war.progression}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Strategic Tactical Map */}
      <div className="bg-black border border-wasteland-700 p-4 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle at center, #00FF41 1px, transparent 1px)",
            backgroundSize: "30px 30px",
          }}
        ></div>
        <h3 className="text-sm uppercase text-terminal mb-4 tracking-widest relative z-10 flex items-center gap-2">
          <MapIcon className="w-3 h-3" /> Tactical Topography
        </h3>
        <div className="relative w-full h-64 border border-wasteland-800 bg-wasteland-950/50 mb-4">
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
            {/* Draw connecting lines between nodes */}
            {mapNodes.map((node, i) => {
              if (i === 0) return null;
              const prev = mapNodes[i - 1];
              return (
                <line
                  key={`line-${i}`}
                  x1={`${prev.x}%`}
                  y1={`${prev.y}%`}
                  x2={`${node.x}%`}
                  y2={`${node.y}%`}
                  stroke="#333"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
              );
            })}
          </svg>

          {mapNodes.map((node, i) => (
            <div
              key={i}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group cursor-crosshair z-10 hover:z-20"
              style={{ left: `${node.x}%`, top: `${node.y}%` }}
            >
              {/* Node Blip */}
              <div
                className={`w-3 h-3 rounded-full border-2 ${node.status === "Destroyed" ? "bg-wasteland-600 border border-terminal border-black shadow-[0_0_8px_rgba(255,0,0,0.5)]" : "bg-terminal border-black shadow-[0_0_8px_rgba(0,255,65,0.5)] animate-pulse"} relative z-10`}
              ></div>

              {/* Node Label */}
              <div className="mt-2 text-center absolute top-3 w-32 pointer-events-none">
                <span className="text-xs font-bold uppercase text-text-light bg-black/90 px-1 py-0.5 border border-wasteland-700 backdrop-blur-sm shadow-xl">
                  {node.name}
                </span>
              </div>

              {/* Hover Details */}
              <div className="absolute bottom-full mb-2 w-48 bg-black border border-wasteland-600 p-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-30 shadow-2xl">
                <span
                  className={`text-xs uppercase tracking-widest px-1 py-0.5 inline-block mb-1 ${node.status === "Destroyed" ? "bg-wasteland-600 border border-terminal text-text-light" : "bg-wasteland-800 text-terminal"}`}
                >
                  {node.status}
                </span>
                <div className="flex flex-wrap gap-1 mt-1">
                  {node.resources.map((res, j) => (
                    <span
                      key={j}
                      className="text-[7px] bg-wasteland-900 border border-wasteland-700 text-text-dim px-1"
                    >
                      {res}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 relative z-10">
          {project.worldState.locations.map((loc, i) => (
            <div
              key={i}
              className="bg-black border border-wasteland-800 p-3 hover:border-wasteland-600 transition-colors"
            >
              <div className="flex justify-between items-center mb-2">
                <h4 className="font-bold text-sm text-text-light uppercase flex items-center gap-2">
                  {loc.status === "Destroyed" ? (
                    <div className="w-1.5 h-1.5 bg-wasteland-600 border border-terminal rounded-full" />
                  ) : (
                    <div className="w-1.5 h-1.5 bg-terminal rounded-full" />
                  )}
                  {loc.name}
                </h4>
                <span
                  className={`text-xs uppercase tracking-widest px-2 py-0.5 ${loc.status === "Destroyed" ? "bg-wasteland-600 border border-terminal text-text-light" : "text-terminal"}`}
                >
                  {loc.status}
                </span>
              </div>
              <div className="flex flex-wrap gap-1 mt-2 border-t border-wasteland-800 pt-2">
                {loc.resources.map((res, j) => (
                  <span key={j} className="text-xs text-text-dim">
                    {res}
                    {j < loc.resources.length - 1 ? "," : ""}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        {project.worldState.territories &&
          project.worldState.territories.length > 0 && (
            <div className="mt-4 pt-4 border-t border-wasteland-800 relative z-10">
              <h4 className="text-xs uppercase text-wasteland-400 mb-2 tracking-widest">
                Regional Hegemony
              </h4>
              <div className="flex flex-wrap gap-2 text-sm">
                {project.worldState.territories.map((terr, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2 bg-wasteland-950 px-2 py-1 border border-wasteland-900"
                  >
                    <span className="text-text-light font-bold">{terr.region}</span>
                    <span className="text-text-dim px-1">Controlled by</span>
                    <span className="text-terminal uppercase">
                      {terr.faction}
                    </span>
                    <span className="bg-black text-wasteland-400 px-1 border border-wasteland-800">
                      {terr.controlPercentage}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <h3 className="text-sm uppercase text-wasteland-400 mb-3 tracking-widest flex items-center gap-2">
            <Globe className="w-3 h-3" /> Faction Power Dynamics
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {project.worldState.factions.map((fac, i) => (
              <div
                key={i}
                className="bg-black border border-wasteland-800 p-4 flex flex-col relative overflow-hidden group"
              >
                <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none select-none">
                  <Users className="w-16 h-16" />
                </div>
                <h4 className="font-bold text-sm text-text-light uppercase mb-2 relative z-10">
                  {fac.name}
                </h4>
                <p className="text-base text-text-light italic mb-4 flex-1 border-l-2 border-wasteland-700 pl-2 relative z-10">
                  "{fac.ideology}"
                </p>
                <div className="relative z-10">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs uppercase text-wasteland-400">
                      Power Projection
                    </span>
                    <span className="text-xs uppercase text-terminal font-bold">
                      {fac.powerLevel}%
                    </span>
                  </div>
                  <div className="w-full bg-wasteland-900 h-1.5 border border-wasteland-800">
                    <div
                      className="bg-terminal h-full transition-all duration-1000 ease-out"
                      style={{ width: `${fac.powerLevel}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-sm uppercase text-wasteland-400 mb-3 tracking-widest flex items-center gap-2">
            <Activity className="w-3 h-3" /> Historical Timeline
          </h3>
          <div className="bg-black border border-wasteland-800 p-4 h-[300px] overflow-y-auto">
            {timelineEvents.length > 0 ? (
              <div className="space-y-4 relative before:absolute before:inset-0 before:left-[5px] before:-ml-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-wasteland-700 before:to-transparent">
                {timelineEvents.map((event, idx) => (
                  <div
                    key={idx}
                    className="relative flex items-start justify-between md:justify-normal md:odd:flex-row-reverse group border-b border-wasteland-900 pb-3 last:border-0 last:pb-0"
                  >
                    <div className="flex items-center justify-center w-3 h-3 rounded-full border-2 border-terminal bg-black group-hover:bg-terminal transition-colors shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow opacity-100 my-1 translate-x-[1px]" />
                    <div className="w-[calc(100%-1.5rem)] md:w-[calc(50%-1.5rem)] px-2">
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs bg-wasteland-900 text-text-light uppercase px-1 py-0.5">
                          Scene {event.sceneNumber}
                        </span>
                      </div>
                      <p className="text-base text-text-light">
                        {event.change}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center opacity-30 text-text-light space-y-2">
                <Activity className="w-6 h-6" />
                <p className="text-base uppercase tracking-widest">
                  No timeline data
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function DirectorTab({
  project,
  onUpdate,
}: {
  project: CinematicProject;
  onUpdate?: (style: string) => void;
}) {
  const directorStyles = [
    {
      name: "Denis Villeneuve",
      description:
        "Slow tension, brutalist scale, atmospheric pacing, and wide establishing shots.",
    },
    {
      name: "Zack Snyder",
      description:
        "High-contrast visuals, speed-ramped action, epic scale, and extreme color grading.",
    },
    {
      name: "Ridley Scott",
      description:
        "Atmospheric sci-fi, smoke and rain, high-contrast chiaroscuro lighting, and lived-in worlds.",
    },
    {
      name: "Found Footage",
      description:
        "Shaky handheld cameras, realistic imperfections, claustrophobic framing, and immediate tension.",
    },
    {
      name: "Documentary",
      description:
        "Observational tracking shots, natural lighting, objective framing, and zoom-pulls.",
    },
    {
      name: "Retro VHS",
      description:
        "Analog distortion, scanlines, color bleeding, unpredictable tracking errors, and lo-fi aesthetics.",
    },
  ];

  const currentStyle = project.directorStyle || "None Active";

  return (
    <div className="space-y-6">
      <div className="bg-wasteland-900 border border-terminal p-4 flex gap-4 items-start relative overflow-hidden">
        <div className="absolute top-0 right-0 p-2 opacity-10">
          <Video className="w-24 h-24 text-terminal" />
        </div>
        <div className="p-3 bg-black border border-wasteland-700 shrink-0">
          <Eye className="w-6 h-6 text-terminal" />
        </div>
        <div className="relative z-10 w-full">
          <span className="text-sm uppercase tracking-widest text-terminal block mb-1">
            AI Director Style Engaged
          </span>
          <h3 className="text-lg text-text-light font-bold uppercase mb-2">
            {currentStyle}
          </h3>
          <p className="text-base text-text-light mb-4 max-w-2xl">
            The virtual director is actively manipulating pacing, shot
            compositions, and tension arcs to align with this defined aesthetic
            constraint.
          </p>

          <div className="mt-4 pt-4 border-t border-wasteland-700 w-full">
            <span className="text-sm uppercase tracking-widest text-text-dim block mb-3">
              Select Director Profile
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {directorStyles.map((style) => (
                <button
                  key={style.name}
                  onClick={() => onUpdate && onUpdate(style.name)}
                  className={`text-left p-3 border transition-colors flex flex-col gap-1 ${
                    currentStyle === style.name
                      ? "bg-terminal/10 border-terminal text-text-light"
                      : "bg-black border-wasteland-700 hover:border-wasteland-500 text-text-dim hover:text-text-light"
                  }`}
                >
                  <span className="text-base font-bold uppercase tracking-wider">
                    {style.name}
                  </span>
                  <span className="text-xs opacity-70 leading-relaxed max-w-[90%]">
                    {style.description}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-wasteland-950 border border-wasteland-800 p-4">
          <span className="text-sm uppercase tracking-widest text-text-dim block mb-3">
            Live Arc Analysis
          </span>
          <div className="space-y-2">
            <div className="flex justify-between text-base">
              <span className="text-wasteland-400">Action/Dialogue Ratio</span>
              <span className="text-terminal">34% / 66%</span>
            </div>
            <div className="w-full bg-wasteland-800 h-1">
              <div className="bg-terminal h-full w-[34%]"></div>
            </div>
            <div className="flex justify-between text-base mt-2">
              <span className="text-wasteland-400">Pacing Velocity</span>
              <span className="text-terminal">Increasing</span>
            </div>
            <div className="flex justify-between text-base">
              <span className="text-wasteland-400">Overall Tension</span>
              <span className="text-terminal">High</span>
            </div>
          </div>
        </div>
        <div className="bg-wasteland-950 border border-wasteland-800 p-4">
          <span className="text-sm uppercase tracking-widest text-text-dim block mb-3">
            Continuity Engine
          </span>
          <ul className="space-y-2 text-base text-text-light">
            <li className="flex items-center gap-2">
              <Check className="w-3 h-3 text-terminal" /> Face Lock models
              synchronized
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3 h-3 text-terminal" /> Prop consistency
              verified
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3 h-3 text-terminal" /> Environmental wear
              tracking active
            </li>
            <li className="flex items-center gap-2 text-terminal">
              <AlertCircle className="w-3 h-3" /> Minor lighting aberration in
              Scene 2
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function PipelineTab({ project }: { project: CinematicProject }) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentStep, setCurrentStep] = useState<string>("INITIALIZING CORE LOOP...");
  const [coreVideoUrl, setCoreVideoUrl] = useState<string | null>(null);
  const [coreError, setCoreError] = useState<string | null>(null);

  const [isTrailerProcessing, setIsTrailerProcessing] = useState(false);
  const [trailerStep, setTrailerStep] = useState<string>("");
  const [trailerVideoUrl, setTrailerVideoUrl] = useState<string | null>(null);
  const [trailerError, setTrailerError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setCoreVideoUrl(null);
    setCoreError(null);
    
    const generatePromise = fetch('/api/generate-video', {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: `Cinematic high quality cinematic film overview: ${project.title}. ${project.genre}.` })
    }).then(async res => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate video");
      return data.videoUrl;
    }).catch(err => {
      setCoreError(err.message);
      return null;
    });

    const steps = [
      "BOOTING AI DIRECTORS...",
      "ANALYZING STORY VARIABLES...",
      "ORCHESTRATING GPU NODES...",
      "SYNTHESIZING CORE SCENARIOS...",
      "FINALIZING ASSET COMPILATION..."
    ];

    for (let i = 0; i < steps.length; i++) {
       setCurrentStep(steps[i]);
       await new Promise(resolve => setTimeout(resolve, 1500 + Math.random() * 1500));
    }
    
    setCurrentStep("AWAITING CLOUD RENDER...");
    const url = await generatePromise;
    if (url) {
       setCoreVideoUrl(url);
    }
    
    setCurrentStep("SEQUENCE COMPILED.");
    setTimeout(() => {
       setIsProcessing(false);
       setCurrentStep("INITIALIZING CORE LOOP...");
    }, 2000);
  };

  const handleTrailerGenerate = async () => {
    if (isTrailerProcessing) return;
    setIsTrailerProcessing(true);
    setTrailerVideoUrl(null);
    setTrailerError(null);
    
    const generatePromise = fetch('/api/generate-video', {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: `Fast-paced action teaser trailer: ${project.title}. ${project.genre}. Dramatic lighting, intense cinematic.` })
    }).then(async res => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate video");
      return data.videoUrl;
    }).catch(err => {
      setTrailerError(err.message);
      return null;
    });

    const steps = [
      "SCANNING TIMELINE FOR APEX MOMENTS...",
      "ISOLATING CONFLICT NODES...",
      "SYNCING PEAK AUDIO FREQUENCIES...",
      "CALCULATING PACING CURVE...",
      "EXPORTING 60-SEC TEASER CUT..."
    ];

    for (let i = 0; i < steps.length; i++) {
       setTrailerStep(steps[i]);
       await new Promise(resolve => setTimeout(resolve, 1500 + Math.random() * 1500));
    }
    
    setTrailerStep("AWAITING CLOUD RENDER...");
    const url = await generatePromise;
    if (url) {
       setTrailerVideoUrl(url);
    }
    
    setTrailerStep("TRAILER TIMELINE COMPILED.");
    setTimeout(() => {
       setIsTrailerProcessing(false);
       setTrailerStep("");
    }, 2500);
  };

  return (
    <div className="space-y-6">
      <span className="text-base uppercase text-text-light tracking-[0.2em] mb-4 block border-b border-wasteland-700 pb-2">
        Render & Automation Pipeline
      </span>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="col-span-2 space-y-4">
          <div className="bg-wasteland-900 border border-wasteland-700 p-4 relative group hover:border-terminal transition-colors">
            <h3 className="text-sm text-text-light font-bold uppercase mb-1">
              Generate Entire Film Workflow
            </h3>
            <p className="text-base text-text-dim mb-4">
              Autonomously orchestrates all AI agents (Story, Dialogue,
              Cinematography, Audio) to generate the full sequence timeline.
            </p>
            <button 
              onClick={handleGenerate}
              disabled={isProcessing}
              className="bg-terminal text-black px-4 py-2 text-base font-bold uppercase tracking-widest flex items-center gap-2 hover:bg-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Cpu className={`w-4 h-4 ${isProcessing ? "animate-pulse" : ""}`} /> 
              {isProcessing ? "PROCESSING..." : "Initialize Core Loop"}
            </button>
            {isProcessing && (
              <div className="mt-4 pt-4 border-t border-wasteland-800">
                <ProgressBar isActive={isProcessing} text={currentStep} />
                <div className="text-xs text-terminal mt-2 font-mono uppercase opacity-70 flex flex-col gap-1">
                  <span>{">"} Accessing Scene Data... OK</span>
                  <span>{">"} Validating Visual Styles... OK</span>
                  <span>{">"} {currentStep}</span>
                </div>
              </div>
            )}
            
            {coreError && (
              <div className="mt-4 p-3 bg-red-900/20 border border-red-500/50 text-red-400 text-xs uppercase">
                ERROR: {coreError}
              </div>
            )}
            
            {coreVideoUrl && !isProcessing && (
              <div className="mt-4 border border-wasteland-700 bg-black relative group">
                <video src={coreVideoUrl} controls autoPlay loop className="w-full h-auto aspect-video object-cover" />
                <div className="absolute top-2 left-2 bg-black/60 px-2 py-1 text-[10px] text-white uppercase font-bold tracking-widest pointer-events-none">
                  Core Loop Sequence Rendered
                </div>
              </div>
            )}
          </div>

          <div className="bg-wasteland-950 border border-wasteland-800 p-4 relative group hover:border-terminal transition-colors">
            <h3 className="text-xs text-text-light font-bold uppercase mb-1">
              AI Trailer Generator
            </h3>
            <p className="text-base text-text-dim mb-4">
              Extract high-tension moments and assemble into a 60-second teaser
              timeline.
            </p>
            <button 
              onClick={handleTrailerGenerate}
              disabled={isTrailerProcessing}
              className="border border-wasteland-600 text-text-light px-3 py-1.5 text-sm font-bold uppercase tracking-widest flex items-center gap-2 hover:bg-wasteland-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Cpu className={`w-3 h-3 ${isTrailerProcessing ? "animate-pulse" : ""}`} />
              {isTrailerProcessing ? "PROCESSING..." : "Draft Trailer"}
            </button>
            {isTrailerProcessing && (
              <div className="mt-4 pt-4 border-t border-wasteland-800">
                <ProgressBar isActive={isTrailerProcessing} text={trailerStep} />
                <div className="text-xs text-terminal mt-2 font-mono uppercase opacity-70 flex flex-col gap-1">
                  <span>{">"} Loading Timeline... OK</span>
                  <span>{">"} Analyzing Tension Curves... OK</span>
                  <span>{">"} {trailerStep}</span>
                </div>
              </div>
            )}
            
            {trailerError && (
              <div className="mt-4 p-3 bg-red-900/20 border border-red-500/50 text-red-400 text-xs uppercase">
                ERROR: {trailerError}
              </div>
            )}
            
            {trailerVideoUrl && !isTrailerProcessing && (
              <div className="mt-4 border border-wasteland-700 bg-black relative group">
                <video src={trailerVideoUrl} controls autoPlay loop className="w-full h-auto aspect-video object-cover" />
                <div className="absolute top-2 left-2 bg-black/60 px-2 py-1 text-[10px] text-white uppercase font-bold tracking-widest pointer-events-none">
                  Teaser Trailer Rendered
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-wasteland-950 border border-wasteland-800 p-4">
            <span className="text-sm uppercase tracking-widest text-text-dim block mb-3">
              GPU Cluster Status
            </span>
            <div className="flex items-center justify-between text-base mb-1">
              <span className="text-text-light">Node 01</span>
              <span className={isProcessing ? "text-terminal animate-pulse" : "text-terminal"}>
                {isProcessing ? "Active" : "Idle"}
              </span>
            </div>
            <div className="flex items-center justify-between text-base mb-1">
              <span className="text-text-light">Node 02</span>
              <span className={isProcessing ? "text-terminal animate-pulse" : "text-terminal"}>
                 {isProcessing ? "Active" : "Idle"}
              </span>
            </div>
            <div className="flex items-center justify-between text-base mb-3">
              <span className="text-text-light">VRAM</span>
              <span className={isProcessing ? "text-red-400" : "text-wasteland-400"}>
                {isProcessing ? "94% usage" : "4% usage"}
              </span>
            </div>
            <button className="w-full text-center border border-dashed border-wasteland-700 text-sm uppercase py-1 text-text-dim hover:text-text-light">
              Check Server Hook
            </button>
          </div>

          <div className="bg-wasteland-950 border border-wasteland-800 p-4 mt-4">
            <span className="text-sm uppercase tracking-widest text-text-dim block mb-3">
              Production Export
            </span>
            <ul className="space-y-2 text-base">
              <li className="flex items-center gap-2 text-text-light hover:text-terminal cursor-pointer">
                <Download className="w-3 h-3" /> Screenplay (PDF)
              </li>
              <li className="flex items-center gap-2 text-text-light hover:text-terminal cursor-pointer">
                <Download className="w-3 h-3" /> Storyboard Matrix
              </li>
              <li className="flex items-center gap-2 text-text-light hover:text-terminal cursor-pointer">
                <Download className="w-3 h-3" /> Project Archive (JSON)
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
