import React, { useState, useRef, useEffect } from 'react';
import {
  Folder as FolderIcon,
  FileText,
  Zap,
  Trash2,
  FolderPlus,
  Settings as SettingsIcon,
  Hash,
  MoreHorizontal,
  Edit2,
  Trash,
  ChevronRight,
  ChevronDown,
  CornerDownRight,
  PanelLeftClose,
  Pin,
  Cloud,
  HardDrive,
  RefreshCw,
  Sun,
  Moon,
} from 'lucide-react';
import { useNotes } from '../context/NotesContext';
import { Folder, SidebarSelection } from '../types/note';
import appIcon from '../../resources/icon.png';

interface SidebarProps {
  onOpenSettings: (tab?: 'general' | 'cloud' | 'backups' | 'export' | 'about') => void;
  onConfirmDeleteFolder: (folderId: string, folderName: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  onOpenSettings,
  onConfirmDeleteFolder,
}) => {
  const {
    folders,
    sidebarSelection,
    setSidebarSelection,
    createFolder,
    renameFolder,
    toggleFolderExpanded,
    moveNoteToFolder,
    tags,
    noteCounts,
    toggleSidebar,
    settings,
    setTheme,
    isSyncing,
  } = useNotes();

  const isDarkActive =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const [isCreatingRootFolder, setIsCreatingRootFolder] = useState(false);
  const [creatingSubfolderParentId, setCreatingSubfolderParentId] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');
  const [contextFolderId, setContextFolderId] = useState<string | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const closeMenu = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setContextFolderId(null);
      }
    };
    if (contextFolderId) {
      document.addEventListener('mousedown', closeMenu);
    }
    return () => document.removeEventListener('mousedown', closeMenu);
  }, [contextFolderId]);

  const handleFinishCreate = (parentId?: string | null) => {
    if (newFolderName.trim()) {
      createFolder(newFolderName.trim(), parentId);
    }
    setIsCreatingRootFolder(false);
    setCreatingSubfolderParentId(null);
    setNewFolderName('');
  };

  const handleStartRename = (id: string, currentName: string) => {
    setEditingFolderId(id);
    setEditingFolderName(currentName);
    setContextFolderId(null);
  };

  const handleFinishRename = (id: string) => {
    if (editingFolderName.trim()) {
      renameFolder(id, editingFolderName.trim());
    }
    setEditingFolderId(null);
  };

  const isSelected = (sel: SidebarSelection) => {
    if (sel.type === 'all' && sidebarSelection.type === 'all') return true;
    if (sel.type === 'pinned' && sidebarSelection.type === 'pinned') return true;
    if (sel.type === 'quick-notes' && sidebarSelection.type === 'quick-notes') return true;
    if (sel.type === 'trash' && sidebarSelection.type === 'trash') return true;
    if (
      sel.type === 'folder' &&
      sidebarSelection.type === 'folder' &&
      sel.folderId === sidebarSelection.folderId
    )
      return true;
    if (
      sel.type === 'tag' &&
      sidebarSelection.type === 'tag' &&
      sel.tag === sidebarSelection.tag
    )
      return true;
    return false;
  };

  const renderFolderItem = (folder: Folder, depth = 0) => {
    const count = noteCounts.byFolder[folder.id] || 0;
    const isFolderActive = isSelected({ type: 'folder', folderId: folder.id });
    const subfolders = folders.filter((f) => f.parentId === folder.id);
    const hasSubfolders = subfolders.length > 0;
    const isExpanded = folder.isExpanded ?? true;

    if (editingFolderId === folder.id) {
      return (
        <div
          key={folder.id}
          style={{
            padding: '4px 8px',
            paddingLeft: `${depth * 14 + 10}px`,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <FolderIcon size={15} color="var(--accent)" />
          <input
            type="text"
            autoFocus
            value={editingFolderName}
            onChange={(e) => setEditingFolderName(e.target.value)}
            onBlur={() => handleFinishRename(folder.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleFinishRename(folder.id);
              if (e.key === 'Escape') setEditingFolderId(null);
            }}
            className="inline-rename-input"
          />
        </div>
      );
    }

    return (
      <React.Fragment key={folder.id}>
        <div
          className={`sidebar-item ${isFolderActive ? 'active' : ''} ${dragOverTarget === folder.id ? 'drag-over' : ''}`}
          onClick={() => setSidebarSelection({ type: 'folder', folderId: folder.id })}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('text/vector-note-id')) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (dragOverTarget !== folder.id) setDragOverTarget(folder.id);
            }
          }}
          onDragLeave={() => {
            if (dragOverTarget === folder.id) setDragOverTarget(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragOverTarget(null);
            const noteId = e.dataTransfer.getData('text/vector-note-id');
            if (noteId) {
              moveNoteToFolder(noteId, folder.id);
            }
          }}
          style={{
            paddingLeft: `${depth * 14 + 8}px`,
            position: 'relative',
          }}
        >
          <div className="sidebar-item-left">
            {hasSubfolders ? (
              <span
                className="sidebar-chevron"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFolderExpanded(folder.id);
                }}
              >
                {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              </span>
            ) : (
              <span style={{ width: '13px', flexShrink: 0 }} />
            )}

            <FolderIcon size={15} color="var(--accent)" />
            <span title={folder.name} style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {folder.name}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
            {count > 0 && <span className="sidebar-item-badge">{count}</span>}
            <button
              type="button"
              className="icon-btn xs sidebar-more-btn"
              onClick={(e) => {
                e.stopPropagation();
                setContextFolderId(contextFolderId === folder.id ? null : folder.id);
              }}
              title="Folder Actions"
            >
              <MoreHorizontal size={13} />
            </button>
          </div>

          {contextFolderId === folder.id && (
            <div
              ref={menuRef}
              className="dropdown-popover"
              style={{ right: '8px', top: '30px', minWidth: '156px' }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  setCreatingSubfolderParentId(folder.id);
                  setContextFolderId(null);
                  setNewFolderName('');
                }}
              >
                <CornerDownRight size={13} color="var(--accent)" />
                <span>New Subfolder</span>
              </button>

              <button
                type="button"
                className="dropdown-item"
                onClick={() => handleStartRename(folder.id, folder.name)}
              >
                <Edit2 size={13} />
                <span>Rename</span>
              </button>

              {folders.length > 1 && folder.id !== 'notes-default' && (
                <>
                  <div className="dropdown-sep" />
                  <button
                    type="button"
                    className="dropdown-item danger"
                    onClick={() => {
                      setContextFolderId(null);
                      onConfirmDeleteFolder(folder.id, folder.name);
                    }}
                  >
                    <Trash size={13} />
                    <span>Delete Folder</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {creatingSubfolderParentId === folder.id && (
          <div
            style={{
              padding: '4px 8px',
              paddingLeft: `${(depth + 1) * 14 + 10}px`,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <FolderIcon size={14} color="var(--accent)" />
            <input
              type="text"
              autoFocus
              placeholder="Subfolder name..."
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onBlur={() => handleFinishCreate(folder.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleFinishCreate(folder.id);
                if (e.key === 'Escape') setCreatingSubfolderParentId(null);
              }}
              className="inline-rename-input"
            />
          </div>
        )}

        {isExpanded && subfolders.map((sub) => renderFolderItem(sub, depth + 1))}
      </React.Fragment>
    );
  };

  const rootFolders = folders.filter((f) => !f.parentId);
  const cloudProvider = settings.cloudSync?.provider || 'none';

  return (
    <aside className="sidebar">
      <div className="sidebar-header titlebar-drag">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }} className="no-drag">
          <img
            src={appIcon}
            alt="Vector Notes"
            style={{ width: '24px', height: '24px', borderRadius: '6px', objectFit: 'contain', display: 'block' }}
          />
          <span className="brand-name">Vector Notes</span>
        </div>
        <button
          type="button"
          className="icon-btn sm no-drag"
          onClick={toggleSidebar}
          title="Collapse Sidebar (Ctrl+\)"
        >
          <PanelLeftClose size={15} />
        </button>
      </div>

      <div className="sidebar-nav no-drag">
        <div className="sidebar-title" style={{ paddingTop: '4px' }}>Library</div>

        <div
          className={`sidebar-item ${isSelected({ type: 'all' }) ? 'active' : ''}`}
          onClick={() => setSidebarSelection({ type: 'all' })}
        >
          <div className="sidebar-item-left">
            <FileText size={15} color="var(--accent)" />
            <span>All Notes</span>
          </div>
          <span className="sidebar-item-badge">{noteCounts.all}</span>
        </div>

        <div
          className={`sidebar-item ${isSelected({ type: 'pinned' }) ? 'active' : ''}`}
          onClick={() => setSidebarSelection({ type: 'pinned' })}
        >
          <div className="sidebar-item-left">
            <Pin size={15} color={isSelected({ type: 'pinned' }) ? 'var(--accent)' : '#d97706'} />
            <span>Pinned</span>
          </div>
          {noteCounts.pinned > 0 && <span className="sidebar-item-badge">{noteCounts.pinned}</span>}
        </div>

        <div
          className={`sidebar-item ${isSelected({ type: 'quick-notes' }) ? 'active' : ''} ${dragOverTarget === 'quick-notes' ? 'drag-over' : ''}`}
          onClick={() => setSidebarSelection({ type: 'quick-notes' })}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('text/vector-note-id')) {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
              if (dragOverTarget !== 'quick-notes') setDragOverTarget('quick-notes');
            }
          }}
          onDragLeave={() => {
            if (dragOverTarget === 'quick-notes') setDragOverTarget(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragOverTarget(null);
            const noteId = e.dataTransfer.getData('text/vector-note-id');
            if (noteId) {
              moveNoteToFolder(noteId, 'quick-notes');
            }
          }}
        >
          <div className="sidebar-item-left">
            <Zap size={15} color="var(--accent)" />
            <span>Quick Notes</span>
          </div>
          {noteCounts.quickNotes > 0 && <span className="sidebar-item-badge">{noteCounts.quickNotes}</span>}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: '14px',
            paddingRight: '4px',
          }}
        >
          <div className="sidebar-title" style={{ padding: '4px 10px' }}>Folders</div>
          <button
            type="button"
            className="icon-btn xs"
            onClick={() => {
              setIsCreatingRootFolder(true);
              setNewFolderName('');
            }}
            title="New Folder"
          >
            <FolderPlus size={14} />
          </button>
        </div>

        {rootFolders.map((f) => renderFolderItem(f, 0))}

        {isCreatingRootFolder && (
          <div style={{ padding: '4px 8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <FolderIcon size={15} color="var(--accent)" />
            <input
              type="text"
              autoFocus
              placeholder="Folder Name..."
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onBlur={() => handleFinishCreate(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleFinishCreate(null);
                if (e.key === 'Escape') setIsCreatingRootFolder(false);
              }}
              className="inline-rename-input"
            />
          </div>
        )}

        <div className="sidebar-title" style={{ marginTop: '14px' }}>Tags</div>
        {tags.length > 0 ? (
          <div className="sidebar-tags-cloud">
            {tags.map(({ tag, count }) => {
              const active = isSelected({ type: 'tag', tag });
              return (
                <button
                  key={tag}
                  type="button"
                  className={`sidebar-tag-chip ${active ? 'active' : ''}`}
                  onClick={() => setSidebarSelection({ type: 'tag', tag })}
                  title={`${count} ${count === 1 ? 'note' : 'notes'}`}
                >
                  <Hash size={11} />
                  <span>{tag}</span>
                  <span className="sidebar-tag-count">{count}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="sidebar-helper-tip">
            Type <code>#tag</code> or use <strong>+ Tag</strong> in any note.
          </div>
        )}

        <div style={{ marginTop: '14px' }}>
          <div
            className={`sidebar-item ${isSelected({ type: 'trash' }) ? 'active' : ''}`}
            onClick={() => setSidebarSelection({ type: 'trash' })}
          >
            <div className="sidebar-item-left">
              <Trash2 size={15} color="#ef4444" />
              <span>Recently Deleted</span>
            </div>
            {noteCounts.trash > 0 && <span className="sidebar-item-badge">{noteCounts.trash}</span>}
          </div>
        </div>
      </div>

      {/* Modern SaaS Footer: Cloud Pill + Instant Light/Dark Switcher + Settings */}
      <div className="sidebar-footer no-drag">
        <button
          type="button"
          className="cloud-status-pill"
          onClick={() => onOpenSettings('cloud')}
          title="Configure Cloud Sync"
        >
          {isSyncing ? (
            <>
              <RefreshCw size={12} className="spin" color="var(--accent)" />
              <span>Syncing...</span>
            </>
          ) : cloudProvider !== 'none' ? (
            <>
              <Cloud size={12} color="var(--accent)" />
              <span>{cloudProvider === 'folder' ? 'Cloud Folder' : 'GitHub Cloud'}</span>
            </>
          ) : (
            <>
              <HardDrive size={12} color="var(--text-muted)" />
              <span>Local</span>
            </>
          )}
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
          <div className="theme-segmented" title="Switch Light / Dark Mode">
            <button
              type="button"
              className={`theme-seg-btn ${!isDarkActive ? 'active' : ''}`}
              onClick={() => setTheme('light')}
              title="Light Mode"
            >
              <Sun size={12} />
            </button>
            <button
              type="button"
              className={`theme-seg-btn ${isDarkActive ? 'active' : ''}`}
              onClick={() => setTheme('dark')}
              title="Dark Mode"
            >
              <Moon size={12} />
            </button>
          </div>

          <button
            type="button"
            className="icon-btn sm"
            onClick={() => onOpenSettings('general')}
            title="Preferences, Cloud & Backups"
          >
            <SettingsIcon size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
};
