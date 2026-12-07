import type { Club } from "@/types";

export const clubs: Club[] = [
  { id: "music", name: "Music Club", short: "Music", color: "#7C3AED", icon: "Music", description: "Vocals, instrumentals, bands and a cappella." },
  { id: "dance", name: "Dance Club", short: "Dance", color: "#DB2777", icon: "Footprints", description: "Classical, western, street and group choreography." },
  { id: "dramatics", name: "Dramatics Club", short: "Dramatics", color: "#DC6B19", icon: "Drama", description: "Stage plays, nukkad, mime and monoacts." },
  { id: "finearts", name: "Fine Arts Club", short: "Fine Arts", color: "#0D9488", icon: "Palette", description: "Sketching, painting, rangoli and sculpture." },
  { id: "literary", name: "Literary Club", short: "Literary", color: "#2563EB", icon: "BookOpen", description: "Creative writing, poetry and word games." },
  { id: "debating", name: "Debating Club", short: "Debating", color: "#9A5B12", icon: "Mic", description: "Parliamentary debate, JAM and extempore." },
  { id: "quizzing", name: "Quizzing Club", short: "Quizzing", color: "#16A34A", icon: "Brain", description: "General, sci-biz-tech and theme quizzes." },
  { id: "pfc", name: "Photography & Films Club", short: "PFC", color: "#475569", icon: "Camera", description: "Photography, photo stories and short films." },
];

export const CLUB_IDS = clubs.map((c) => c.id);
