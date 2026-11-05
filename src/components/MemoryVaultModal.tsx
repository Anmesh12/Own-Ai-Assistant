import React, { useState, useEffect } from "react";
import { 
  Brain, 
  Search, 
  Trash2, 
  Plus, 
  X, 
  Sparkles, 
  Clock, 
  User, 
  Heart, 
  Target, 
  FolderGit2, 
  Users, 
  Flame, 
  SlidersHorizontal 
} from "lucide-react";
import { MemoryItem, MemoryCategory } from "../types";

interface MemoryVaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string;
  onMemoryMutated?: () => void;
}

const CATEGORY_CONFIG: Record<MemoryCategory, { label: string; icon: any; color: string; bg: string }> = {
  identity: { label: "Identity", icon: User, color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/20" },
  preference: { label: "Preferences", icon: Heart, color: "text-fuchsia-400", bg: "bg-fuchsia-500/10 border-fuchsia-500/20" },
  goal: { label: "Goals", icon: Target, color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
  project: { label: "Projects", icon: FolderGit2, color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/20" },
  relationship: { label: "People", icon: Users, color: "text-pink-400", bg: "bg-pink-500/10 border-pink-500/20" },
  emotional: { label: "Milestones", icon: Flame, color: "text-rose-400", bg: "bg-rose-500/10 border-rose-500/20" },
  behavioral: { label: "Habits", icon: SlidersHorizontal, color: "text-indigo-400", bg: "bg-indigo-500/10 border-indigo-500/20" },
};

export const MemoryVaultModal: React.FC<MemoryVaultModalProps> = ({
  isOpen,
  onClose,
  userId = "default_user",
  onMemoryMutated
}) => {
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [showAddForm, setShowAddForm] = useState(false);

  // New Memory Form State
  const [newCategory, setNewCategory] = useState<MemoryCategory>("preference");
  const [newKeyPhrase, setNewKeyPhrase] = useState("");
  const [newDetail, setNewDetail] = useState("");
  const [newImportance, setNewImportance] = useState(3);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchMemories = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/memories?userId=${encodeURIComponent(userId)}`);
      const data = await res.json();
      if (data.memories) {
        setMemories(data.memories);
        localStorage.setItem("ada_persisted_memories", JSON.stringify(data.memories));
      }
    } catch (err) {
      console.error("Failed to load memories:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchMemories();
    }
  }, [isOpen, userId]);

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/memories/${id}`, { method: "DELETE" });
      setMemories(prev => {
        const next = prev.filter(m => m.id !== id);
        localStorage.setItem("ada_persisted_memories", JSON.stringify(next));
        return next;
      });
      if (onMemoryMutated) onMemoryMutated();
    } catch (err) {
      console.error("Failed to delete memory:", err);
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm("Are you sure you want Ada to forget everything about you? This cannot be undone.")) {
      return;
    }
    try {
      await fetch(`/api/memories/clear?userId=${encodeURIComponent(userId)}`, { method: "DELETE" });
      setMemories([]);
      localStorage.removeItem("ada_persisted_memories");
      if (onMemoryMutated) onMemoryMutated();
    } catch (err) {
      console.error("Failed to clear memories:", err);
    }
  };

  const handleCreateMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyPhrase.trim() || !newDetail.trim()) return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/memories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          category: newCategory,
          keyPhrase: newKeyPhrase.trim(),
          detail: newDetail.trim(),
          importance: newImportance
        })
      });
      const data = await res.json();
      if (data.success && data.memory) {
        setMemories(prev => [data.memory, ...prev]);
        setNewKeyPhrase("");
        setNewDetail("");
        setShowAddForm(false);
        if (onMemoryMutated) onMemoryMutated();
      }
    } catch (err) {
      console.error("Failed to save memory:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const filteredMemories = memories.filter(m => {
    const matchesCat = selectedCategory === "all" || m.category === selectedCategory;
    const matchesQuery = 
      m.keyPhrase.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.detail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesQuery;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div 
        className="w-full max-w-2xl bg-[#090d16] border border-white/10 rounded-3xl shadow-[0_0_80px_rgba(99,102,241,0.25)] flex flex-col max-h-[85vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white font-display flex items-center gap-2">
                Ada's Memory Vault
                <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {memories.length} Memories
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Persistent lifelong memories retained across conversations, months & years.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 transition-colors flex items-center gap-1.5 text-xs font-medium"
              title="Add memory manually"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add Memory</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Add Memory Expander */}
        {showAddForm && (
          <form onSubmit={handleCreateMemory} className="p-4 bg-indigo-950/20 border-b border-indigo-500/20 flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-300">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Teach Ada a Fact Manually
              </span>
              <button 
                type="button" 
                onClick={() => setShowAddForm(false)}
                className="text-slate-400 hover:text-white text-[11px]"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={newCategory}
                onChange={e => setNewCategory(e.target.value as MemoryCategory)}
                className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
              >
                <option value="preference">Preference (Favorites, Tastes)</option>
                <option value="identity">Identity (Name, Job, City)</option>
                <option value="goal">Goal (Startup, Fitness, AI)</option>
                <option value="project">Project (Apps, Channels)</option>
                <option value="relationship">Relationship (Friends, Partner)</option>
                <option value="emotional">Milestone (Achievements, Life)</option>
                <option value="behavioral">Habit (Communication style)</option>
              </select>

              <input
                type="text"
                placeholder="Key Phrase (e.g. Favorite game: GTA 6)"
                value={newKeyPhrase}
                onChange={e => setNewKeyPhrase(e.target.value)}
                className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-500 sm:col-span-2"
                required
              />
            </div>

            <textarea
              placeholder="Full details or context (e.g. Loves open world sandbox games, hyped for Vice City return in GTA 6)"
              value={newDetail}
              onChange={e => setNewDetail(e.target.value)}
              className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-500 h-16 resize-none"
              required
            />

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>Importance:</span>
                {[1, 2, 3, 4, 5].map(lvl => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setNewImportance(lvl)}
                    className={`w-6 h-6 rounded-lg text-[10px] font-bold border transition-colors ${
                      newImportance >= lvl
                        ? "bg-indigo-500 text-white border-indigo-400"
                        : "bg-white/5 text-slate-500 border-white/10"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-lg shadow-indigo-600/30 transition-all disabled:opacity-50"
              >
                {isSubmitting ? "Saving..." : "Store Fact"}
              </button>
            </div>
          </form>
        )}

        {/* Search & Category Filter Toolbar */}
        <div className="p-4 border-b border-white/5 flex flex-col gap-3 bg-white/[0.01]">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search memories, topics, people, or preferences..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-black/40 border border-white/10 rounded-xl text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar text-xs">
            <button
              onClick={() => setSelectedCategory("all")}
              className={`px-3 py-1 rounded-lg font-medium transition-colors whitespace-nowrap ${
                selectedCategory === "all"
                  ? "bg-white/20 text-white"
                  : "bg-white/5 text-slate-400 hover:text-white"
              }`}
            >
              All ({memories.length})
            </button>
            {(Object.keys(CATEGORY_CONFIG) as MemoryCategory[]).map(cat => {
              const cfg = CATEGORY_CONFIG[cat];
              const count = memories.filter(m => m.category === cat).length;
              const Icon = cfg.icon;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                    selectedCategory === cat
                      ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
                      : "bg-white/5 text-slate-400 hover:text-white border border-transparent"
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {cfg.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Memories List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 custom-scrollbar">
          {loading ? (
            <div className="h-40 flex items-center justify-center text-xs text-slate-500 font-mono">
              Loading memory bank...
            </div>
          ) : filteredMemories.length === 0 ? (
            <div className="h-48 flex flex-col items-center justify-center text-center p-6 bg-white/[0.01] rounded-2xl border border-white/5">
              <Brain className="w-8 h-8 text-slate-600 mb-2" />
              <p className="text-sm font-semibold text-slate-300">No memories match</p>
              <p className="text-xs text-slate-500 max-w-xs mt-1">
                {memories.length === 0
                  ? "Talk to Ada naturally! Tell her your name, your favorite games, goals, or projects and she will remember."
                  : "Try clearing your search query or choosing another category."}
              </p>
            </div>
          ) : (
            filteredMemories.map(mem => {
              const cfg = CATEGORY_CONFIG[mem.category] || CATEGORY_CONFIG.preference;
              const Icon = cfg.icon;
              return (
                <div
                  key={mem.id}
                  className="p-3.5 bg-white/[0.02] hover:bg-white/[0.04] border border-white/5 hover:border-white/10 rounded-2xl transition-all duration-200 group flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center border ${cfg.bg} ${cfg.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-white tracking-tight">
                          {mem.keyPhrase}
                        </span>
                        <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded border ${cfg.bg} ${cfg.color}`}>
                          {cfg.label}
                        </span>
                        {mem.importance >= 4 && (
                          <span className="text-[9px] font-mono px-1 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                            ★ High Impact
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        {mem.detail}
                      </p>

                      <div className="flex items-center gap-4 mt-2 text-[10px] font-mono text-slate-500">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(mem.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                        </span>
                        <span>Recalled: {mem.accessCount || 1}×</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => handleDelete(mem.id)}
                    className="opacity-0 group-hover:opacity-100 p-2 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-all shrink-0"
                    title="Forget this memory"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 flex items-center justify-between text-xs text-slate-500 bg-white/[0.01]">
          <span className="font-mono text-[10px]">
            SYNAPSE: HYBRID EMBEDDING (gemini-embedding-2-preview) + REALTIME RECALL
          </span>

          {memories.length > 0 && (
            <button
              onClick={handleClearAll}
              className="text-red-400 hover:text-red-300 transition-colors text-xs"
            >
              Clear All Memory
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
