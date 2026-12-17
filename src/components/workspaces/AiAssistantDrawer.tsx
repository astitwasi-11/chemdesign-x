import React, { useState } from 'react';
import { Loader2, Send, Sparkles, X } from 'lucide-react';
import { EngineeringProject, WorkspaceId } from '../../types/engineering';

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  activeWorkspace: WorkspaceId;
  activeProject: EngineeringProject;
  aiModel: string;
}

export const AiAssistantDrawer: React.FC<AiAssistantDrawerProps> = ({
  open,
  onClose,
  activeWorkspace,
  activeProject,
  aiModel,
}) => {
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([
    {
      role: 'assistant',
      content:
        'I am your CHEMDESIGN X Process Engineering Assistant. I can inspect your active P&ID, explain equations, flag missing process data, or interpret mass/energy results without altering your files.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const nextMsgs = [...messages, { role: 'user' as const, content: input.trim() }];
    setMessages(nextMsgs);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMsgs,
          model: aiModel,
          workspaceContext: {
            activeWorkspace,
            projectName: activeProject.name,
            equipmentSummary: activeProject.processModel?.equipment.map((eq) => `${eq.tag}: ${eq.name} (${eq.type})`),
            streamCount: activeProject.processModel?.streams.length ?? 0,
            validationIssues: activeProject.processModel?.validation_results.slice(0, 6),
            recentCalculations: activeProject.calculations.slice(0, 3).map((c) => ({
              module: c.module,
              title: c.title,
              outputs: c.outputs,
            })),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Assistant request failed.');
      setMessages((m) => [...m, { role: 'assistant', content: data.reply }]);
    } catch (err: any) {
      setMessages((m) => [
        ...m,
        { role: 'assistant', content: `Error: ${err.message || 'Unable to reach AI assistant.'}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside className="fixed inset-y-0 right-0 w-full sm:w-96 z-50 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col">
      <div className="h-[60px] px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <Sparkles className="w-4 h-4 text-blue-600 dark:text-cyan-400" />
          AI Engineering Assistant
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close Assistant">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 py-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
        Context: {activeWorkspace} · {activeProject.name}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`p-3 rounded-xl leading-relaxed whitespace-pre-wrap ${
              m.role === 'user'
                ? 'ml-8 bg-blue-600 text-white'
                : 'mr-4 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200'
            }`}
          >
            {m.content}
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Analyzing engineering context…
          </div>
        )}
      </div>

      <form onSubmit={sendMessage} className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about equipment, equations, or P&ID..."
          className="flex-1 px-3 py-2 min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="p-2.5 min-h-[40px] rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          aria-label="Send message"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
};
