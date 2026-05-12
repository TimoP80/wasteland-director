import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// The main model we will use for text generation
const MODEL_NAME = "gemini-3.1-pro-preview";

export interface CinematicProject {
  title: string;
  logline: string;
  synopsis: string;
  tone: string;
  directorStyle: string; // Directing style, e.g. "Denis Villeneuve-inspired slow tension"
  worldState: {
    locations: Array<{ name: string; status: string; resources: string[] }>;
    factions: Array<{ name: string; powerLevel: number; ideology: string }>;
    territories?: Array<{ faction: string; region: string; controlPercentage: number }>;
    globalSupplies?: { fuel: number; water: number; ammo: number };
    wars?: Array<{ combatants: string[]; status: string; progression: number }>; 
  };
  characters: Array<{
    name: string;
    role: string;
    appearance: string;
    gear: string;
    backstory: string;
    faction: string;
    memories: string[];
    metrics: { health: number; morale: number; radiation: number };
  }>;
  scenes: Array<{
    sceneNumber: number;
    location: string;
    lighting: string;
    weather: string;
    cameraMovement: string;
    action: string;
    emotionalTone: string;
    cinematicPrompt: string; // The GenAI prompt for an image/video generator
    soundtrackMood: string;
    dialogue: Array<{
      speaker: string;
      line: string;
      delivery: string;
    }>;
    cinematography: {
      shotType: string;
      focalLength: string;
      cameraRig: string;
    };
    audioLayers: {
      ambience: string;
      foley: string;
      score: string;
    };
    worldStateChanges: string[];
  }>;
  soundtrack: {
    mainTheme: string;
    instruments: string[];
    ambientSounds: string[];
  };
  visualStyle: {
    grading: string;
    filmGrain: string;
    lens: string;
    keyColors: string[];
  };
}

export async function generateCinematicProject(
  userPrompt: string,
): Promise<CinematicProject> {
  const systemInstruction = `You are the Wasteland Director, an expert post-apocalyptic cinematic AI. 
Generate a complete, highly-detailed conceptual film project (logline, characters, scenes with detailed dialogue and camera directions, and visual/audio themes) based on the user's idea. 
Assume a gritty, dark, survival horror, or retro-futurism aesthetic typical of the genre.
Your response MUST match the provided JSON schema.`;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: userPrompt,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: "The title of the film." },
          logline: {
            type: Type.STRING,
            description: "A one or two sentence summary of the film.",
          },
          synopsis: {
            type: Type.STRING,
            description: "A detailed paragraph explaining the plot.",
          },
          tone: {
            type: Type.STRING,
            description:
              "The overarching tone (e.g., Gritty realism, Retro-futurism).",
          },
          directorStyle: {
            type: Type.STRING,
            description:
              "Directing style (e.g., Denis Villeneuve slow tension, Zack Snyder action).",
          },
          worldState: {
            type: Type.OBJECT,
            properties: {
              locations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    status: { type: Type.STRING },
                    resources: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ["name", "status"],
                },
              },
              factions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    powerLevel: { type: Type.INTEGER },
                    ideology: { type: Type.STRING },
                  },
                  required: ["name", "powerLevel", "ideology"],
                },
              },
              territories: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    faction: { type: Type.STRING },
                    region: { type: Type.STRING },
                    controlPercentage: { type: Type.INTEGER }
                  },
                  required: ["faction", "region", "controlPercentage"]
                }
              },
              globalSupplies: {
                type: Type.OBJECT,
                properties: {
                  fuel: { type: Type.INTEGER },
                  water: { type: Type.INTEGER },
                  ammo: { type: Type.INTEGER }
                },
                required: ["fuel", "water", "ammo"]
              },
              wars: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    combatants: { type: Type.ARRAY, items: { type: Type.STRING } },
                    status: { type: Type.STRING },
                    progression: { type: Type.INTEGER, description: "0 to 100 percentage" }
                  },
                  required: ["combatants", "status", "progression"]
                }
              }
            },
            required: ["locations", "factions", "territories", "globalSupplies", "wars"],
          },
          characters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                role: { type: Type.STRING },
                appearance: { type: Type.STRING },
                gear: {
                  type: Type.STRING,
                  description: "Armor, weapons, and accessories.",
                },
                backstory: { type: Type.STRING },
                faction: { type: Type.STRING },
                memories: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Past trauma, alliances, betrayals.",
                },
                metrics: {
                  type: Type.OBJECT,
                  properties: {
                    health: { type: Type.INTEGER },
                    morale: { type: Type.INTEGER },
                    radiation: { type: Type.INTEGER },
                  },
                  required: ["health", "morale", "radiation"],
                },
              },
              required: [
                "name",
                "role",
                "appearance",
                "gear",
                "backstory",
                "faction",
                "memories",
                "metrics",
              ],
            },
          },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sceneNumber: { type: Type.INTEGER },
                location: {
                  type: Type.STRING,
                  description: "Detailed physical environment.",
                },
                lighting: {
                  type: Type.STRING,
                  description:
                    "e.g., 'Harsh noon sun', 'Flickering fluorescent'",
                },
                weather: { type: Type.STRING },
                cameraMovement: {
                  type: Type.STRING,
                  description: "e.g., 'Slow tracking shot', 'Handheld shaky'",
                },
                action: {
                  type: Type.STRING,
                  description: "What happens in the scene.",
                },
                emotionalTone: { type: Type.STRING },
                cinematicPrompt: {
                  type: Type.STRING,
                  description:
                    "A technical prompt designed for an AI image/video generator (e.g., Midjourney/Veo), including lighting, focal length, film stock, etc.",
                },
                soundtrackMood: { type: Type.STRING },
                dialogue: {
                  type: Type.ARRAY,
                  description: "Dialogue lines in the scene, if any.",
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      speaker: { type: Type.STRING },
                      line: { type: Type.STRING },
                      delivery: {
                        type: Type.STRING,
                        description:
                          "e.g., 'Whispering, terrified', 'Over radio static'",
                      },
                    },
                    required: ["speaker", "line", "delivery"],
                  },
                },
                cinematography: {
                  type: Type.OBJECT,
                  properties: {
                    shotType: {
                      type: Type.STRING,
                      description: "e.g., Medium Shot, Extreme Close-Up",
                    },
                    focalLength: {
                      type: Type.STRING,
                      description: "e.g., 50mm, 14mm Anamorphic",
                    },
                    cameraRig: {
                      type: Type.STRING,
                      description: "e.g., Steadicam, Drone, Handheld",
                    },
                  },
                  required: ["shotType", "focalLength", "cameraRig"],
                },
                audioLayers: {
                  type: Type.OBJECT,
                  properties: {
                    ambience: {
                      type: Type.STRING,
                      description: "e.g., Howling wind, distant sirens.",
                    },
                    foley: {
                      type: Type.STRING,
                      description: "e.g., Crunching glass, metallic creaks.",
                    },
                    score: {
                      type: Type.STRING,
                      description: "e.g., Low synth drone.",
                    },
                  },
                  required: ["ambience", "foley", "score"],
                },
                worldStateChanges: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    "How this scene alters the world (e.g., 'Bunker destroyed').",
                },
              },
              required: [
                "sceneNumber",
                "location",
                "lighting",
                "weather",
                "cameraMovement",
                "action",
                "cinematicPrompt",
                "dialogue",
                "cinematography",
                "audioLayers",
                "worldStateChanges",
              ],
            },
          },
          soundtrack: {
            type: Type.OBJECT,
            properties: {
              mainTheme: { type: Type.STRING },
              instruments: { type: Type.ARRAY, items: { type: Type.STRING } },
              ambientSounds: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["mainTheme", "instruments", "ambientSounds"],
          },
          visualStyle: {
            type: Type.OBJECT,
            properties: {
              grading: {
                type: Type.STRING,
                description:
                  "Color grading notes, e.g., 'Teal and orange, high contrast'",
              },
              filmGrain: { type: Type.STRING },
              lens: { type: Type.STRING },
              keyColors: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["grading", "filmGrain", "lens", "keyColors"],
          },
        },
        required: [
          "title",
          "logline",
          "synopsis",
          "tone",
          "directorStyle",
          "worldState",
          "characters",
          "scenes",
          "soundtrack",
          "visualStyle",
        ],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error("Failed to generate project: empty response");
  }

  return JSON.parse(text) as CinematicProject;
}

export async function generateNextScene(
  project: CinematicProject,
): Promise<CinematicProject["scenes"][0]> {
  const systemInstruction = `You are a visionary post-apocalyptic cinematic director and screenwriter.
Given the current project overview, characters, and the timeline of preceding scenes, generate the NEXT logical scene in the sequence. It must propel the narrative forward while maintaining the visual and tonal consistency of the project.`;

  const context = JSON.stringify({
    title: project.title,
    logline: project.logline,
    synopsis: project.synopsis,
    tone: project.tone,
    directorStyle: project.directorStyle,
    worldState: project.worldState,
    visualStyle: project.visualStyle,
    characters: project.characters,
    precedingScenes: project.scenes.map((s) => ({
      sceneNumber: s.sceneNumber,
      action: s.action,
      location: s.location,
    })),
  });

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Project Context: ${context}\nGenerate the next scene (Scene Number ${project.scenes.length + 1}).`,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          sceneNumber: {
            type: Type.INTEGER,
            description: "Must be strictly sequential",
          },
          location: {
            type: Type.STRING,
            description: "EXT. RUINED CITY - DAY or INT. BUNKER - NIGHT",
          },
          lighting: {
            type: Type.STRING,
            description:
              "e.g., 'Harsh overhead sunlight', 'Flickering neon red'",
          },
          weather: { type: Type.STRING },
          cameraMovement: {
            type: Type.STRING,
            description: "e.g., 'Slow tracking shot', 'Handheld shaky'",
          },
          action: {
            type: Type.STRING,
            description: "What happens in the scene.",
          },
          emotionalTone: { type: Type.STRING },
          cinematicPrompt: {
            type: Type.STRING,
            description:
              "A technical prompt designed for an AI image/video generator (e.g., Midjourney/Veo), including lighting, focal length, film stock, etc.",
          },
          soundtrackMood: { type: Type.STRING },
          dialogue: {
            type: Type.ARRAY,
            description: "Dialogue lines in the scene, if any.",
            items: {
              type: Type.OBJECT,
              properties: {
                speaker: { type: Type.STRING },
                line: { type: Type.STRING },
                delivery: {
                  type: Type.STRING,
                  description:
                    "e.g., 'Whispering, terrified', 'Over radio static'",
                },
              },
              required: ["speaker", "line", "delivery"],
            },
          },
          cinematography: {
            type: Type.OBJECT,
            properties: {
              shotType: {
                type: Type.STRING,
                description: "e.g., Medium Shot, Extreme Close-Up",
              },
              focalLength: {
                type: Type.STRING,
                description: "e.g., 50mm, 14mm Anamorphic",
              },
              cameraRig: {
                type: Type.STRING,
                description: "e.g., Steadicam, Drone, Handheld",
              },
            },
            required: ["shotType", "focalLength", "cameraRig"],
          },
          audioLayers: {
            type: Type.OBJECT,
            properties: {
              ambience: {
                type: Type.STRING,
                description: "e.g., Howling wind, distant sirens.",
              },
              foley: {
                type: Type.STRING,
                description: "e.g., Crunching glass, metallic creaks.",
              },
              score: {
                type: Type.STRING,
                description: "e.g., Low synth drone.",
              },
            },
            required: ["ambience", "foley", "score"],
          },
          worldStateChanges: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description:
              "How this scene alters the world (e.g., 'Bunker destroyed').",
          },
        },
        required: [
          "sceneNumber",
          "location",
          "lighting",
          "weather",
          "cameraMovement",
          "action",
          "cinematicPrompt",
          "dialogue",
          "cinematography",
          "audioLayers",
          "worldStateChanges",
        ],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error("Failed to generate scene: empty response");
  }

  return JSON.parse(text) as CinematicProject["scenes"][0];
}

export async function suggestSoundtrackDetails(
  theme: string,
  type: "instruments" | "ambientSounds",
): Promise<string[]> {
  const systemInstruction = `You are an expert post-apocalyptic cinematic audio director.
Based on the main theme, generate 5-8 descriptive ${type === "instruments" ? "instrumentation ideas" : "ambient foley sounds"}.
Output a JSON array of strings.`;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Main theme: ${theme}`,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error("Failed to generate suggestions.");
  }
  return JSON.parse(text) as string[];
}

export async function generateSceneImage(prompt: string): Promise<string> {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-image",
    contents: {
      parts: [
        {
          text: prompt,
        },
      ],
    },
    config: {
      imageConfig: {
        aspectRatio: "16:9",
      },
    },
  });

  const parts = response.candidates?.[0]?.content?.parts || [];
  for (const part of parts) {
    if (part.inlineData) {
      const base64EncodeString = part.inlineData.data;
      // Depending on the version, mimeType might be returned, or we default to image/png
      const mimeType = part.inlineData.mimeType || "image/png";
      return `data:${mimeType};base64,${base64EncodeString}`;
    }
  }
  throw new Error("Failed to generate image: empty response");
}
