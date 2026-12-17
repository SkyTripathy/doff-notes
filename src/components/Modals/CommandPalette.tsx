import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  FileText,
  Folder as FolderIcon,
  Plus,
  Moon,
  Sun,
  Cloud,
  Maximize2,
  Hash,
  Settings,
  CornerDownLeft,
} from 'lucide-react';
import { useNotes } from '../../context/NotesContext';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
}

interface PaletteItem {
  id: string;
  label: string;
  subtitle?: string;
  icon: React.ReactNode;
  group: 'Actions' | 'Notes' | 'Folders' | 'Tags';
  onSelect: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onOpenSettings,
}) => {
  const {
    notes,
    folders,
    tags,
    settings,
    setActiveNoteId,
    setSidebarSelection,
    createNote,
    setTheme,
    toggleFocusMode,
    syncNow,
  } = useNotes();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.toLowerCase().trim();
    const list: PaletteItem[] = [];

    const actions: PaletteItem[] = [
      {
        id: 'act-new-note',
        label: 'Create New Note',
        subtitle: 'Ctrl + N',
        icon: <Plus size={15} color="var(--accent)" />,
        group: 'Actions',
        onSelect: () => createNote(),
      },
      {
        id: 'act-focus',
        label: 'Toggle Focus Mode',
        subtitle: 'Ctrl + Shift + F',
        icon: <Maximize2 size={15} color="var(--accent)" />,
        group: 'Actions',
        onSelect: () => toggleFocusMode(),
      },
      {
        id: 'act-theme',
        label: settings.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        subtitle: 'Appearance',
        icon: settings.theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />,
        group: 'Actions',
        onSelect: () => setTheme(settings.theme === 'dark' ? 'light' : 'dark'),
      },
      {
        id: 'act-settings',
        label: 'Open Preferences & Cloud Sync',
        subtitle: 'Backups, Sync, Export',
        icon: <Settings size={15} />,
        group: 'Actions',
        onSelect: () => onOpenSettings(),
      },
    ];

    if (settings.cloudSync?.provider && settings.cloudSync.provider !== 'none') {
      actions.push({
        id: 'act-sync',
        label: 'Sync Notes to Cloud Now',
        subtitle: `Provider: ${settings.cloudSync.provider}`,
        icon: <Cloud size={15} color="var(--accent)" />,
        group: 'Actions',
        onSelect: () => syncNow(false),
      });
    }

    for (const act of actions) {
      if (!q || act.label.toLowerCase().includes(q) || act.subtitle?.toLowerCase().includes(q)) {
        list.push(act);
      }
    }

    const activeNotes = notes.filter((n) => !n.isDeleted);
    for (const n of activeNotes) {
      const title = n.title || 'New Note';
      if (
        !q ||
        title.toLowerCase().includes(q) ||
        n.snippet.toLowerCase().includes(q) ||
        n.tags?.some((t) => t.toLowerCase().includes(q))
      ) {
        const folderName = folders.find((f) => f.id === n.folderId)?.name || 'Notes';
        list.push({
          id: `note-${n.id}`,
          label: title,
          subtitle: folderName,
          icon: <FileText size={15} color="var(--text-secondary)" />,
          group: 'Notes',
          onSelect: () => {
            setSidebarSelection({ type: 'all' });
            setActiveNoteId(n.id);
          },
        });
      }
    }

    for (const f of folders) {
      if (!q || f.name.toLowerCase().includes(q)) {
        list.push({
          id: `folder-${f.id}`,
          label: f.name,
          subtitle: 'Folder',
          icon: <FolderIcon size={15} color="var(--accent)" />,
          group: 'Folders',
          onSelect: () => setSidebarSelection({ type: 'folder', folderId: f.id }),
        });
      }
    }

    for (const t of tags) {
      if (!q || t.tag.toLowerCase().includes(q)) {
        list.push({
          id: `tag-${t.tag}`,
          label: `#${t.tag}`,
          subtitle: `${t.count} note${t.count === 1 ? '' : 's'}`,
          icon: <Hash size={15} color="var(--accent)" />,
          group: 'Tags',
          onSelect: () => setSidebarSelection({ type: 'tag', tag: t.tag }),
        });
      }
    }

    return list.slice(0, 24);
  }, [query, notes, folders, tags, settings, createNote, toggleFocusMode, setTheme, onOpenSettings, syncNow, setSidebarSelection, setActiveNoteId]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [items.length]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[selectedIndex]) {
      e.preventDefault();
      items[selectedIndex].onSelect();
      onClose();
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="command-palette-box" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
        <div className="command-input-row">
          <Search size={17} color="var(--accent)" />
          <input
            type="text"
            autoFocus
            className="command-input"
            placeholder="Search notes, folders, #tags, or commands..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <kbd className="command-esc-kbd">ESC</kbd>
        </div>

        <div className="command-results-list">
          {items.length === 0 ? (
            <div style={{ padding: '28px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
              No matching notes or commands
            </div>
          ) : (
            items.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`command-result-item ${active ? 'active' : ''}`}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    item.onSelect();
                    onClose();
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    {item.icon}
                    <span className="command-result-title">{item.label}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    {item.subtitle && <span className="command-result-sub">{item.subtitle}</span>}
                    {active && <CornerDownLeft size={12} color="var(--accent)" />}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
