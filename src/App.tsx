import React, { useState, useEffect } from 'react';
import { NotesProvider, useNotes } from './context/NotesContext';
import { Sidebar } from './components/Sidebar';
import { NotesList } from './components/NotesList';
import { NoteEditor } from './components/Editor/NoteEditor';
import { LockNoteModal } from './components/Modals/LockNoteModal';
import { SettingsModal } from './components/Modals/SettingsModal';
import { CommandPalette } from './components/Modals/CommandPalette';
import { ConfirmModal } from './components/Modals/ConfirmModal';
import { Minus, Square, X, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { isElectron } from './services/storage';

type ConfirmState =
  | null
  | { type: 'delete-note'; noteId: string }
  | { type: 'empty-trash' }
  | { type: 'delete-folder'; folderId: string; folderName: string };

const MainLayout: React.FC = () => {
  const {
    isSidebarOpen,
    isNotesListOpen,
    isFocusMode,
    createNote,
    toggleSidebar,
    toggleNotesList,
    toggleFocusMode,
    setIsFocusMode,
    permanentlyDeleteNote,
    emptyTrash,
    deleteFolder,
    flushPendingEdits,
    syncNow,
    addToast,
    toasts,
    dismissToast,
  } = useNotes();

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'general' | 'cloud' | 'backups' | 'export' | 'about'>('general');
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [lockModalNoteId, setLockModalNoteId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);

  const openSettings = (tab: 'general' | 'cloud' | 'backups' | 'export' | 'about' = 'general') => {
    setSettingsTab(tab);
    setIsSettingsOpen(true);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K: Spotlight Command Palette
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
      // Ctrl+S: Immediate Save + Cloud Sync (if configured)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        flushPendingEdits();
        syncNow(true).then((synced) => {
          if (synced) {
            addToast({ type: 'success', message: 'Saved & Cloud Synced' });
          } else {
            addToast({ type: 'success', message: 'Saved locally' });
          }
        });
      }
      // Ctrl+N: New Note
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        createNote();
      }
      // Ctrl+\: Toggle Folder Sidebar
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        toggleSidebar();
      }
      // Ctrl+Shift+L: Toggle Notes List
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        toggleNotesList();
      }
      // Ctrl+Shift+F: Toggle Focus Mode
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFocusMode();
      }
      // Escape: Exit Focus Mode
      if (e.key === 'Escape' && isFocusMode && !isCommandPaletteOpen && !isSettingsOpen) {
        e.preventDefault();
        setIsFocusMode(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    createNote,
    toggleSidebar,
    toggleNotesList,
    toggleFocusMode,
    isFocusMode,
    setIsFocusMode,
    isCommandPaletteOpen,
    isSettingsOpen,
    flushPendingEdits,
    syncNow,
    addToast,
  ]);

  const handleMinimize = () => window.electronAPI?.minimizeWindow();
  const handleMaximize = () => window.electronAPI?.maximizeWindow();
  const handleClose = () => {
    flushPendingEdits();
    window.electronAPI?.closeWindow();
  };

  return (
    <div className={`app-container ${isFocusMode ? 'focus-mode' : ''}`}>
      {isSidebarOpen && !isFocusMode && (
        <Sidebar
          onOpenSettings={openSettings}
          onConfirmDeleteFolder={(folderId, folderName) =>
            setConfirmState({ type: 'delete-folder', folderId, folderName })
          }
        />
      )}

      {isNotesListOpen && !isFocusMode && (
        <NotesList
          onOpenLockModal={(id) => setLockModalNoteId(id)}
          onConfirmPermanentDelete={(noteId) =>
            setConfirmState({ type: 'delete-note', noteId })
          }
          onConfirmEmptyTrash={() => setConfirmState({ type: 'empty-trash' })}
        />
      )}

      <NoteEditor
        onOpenLockModal={(id) => setLockModalNoteId(id)}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onConfirmPermanentDelete={(noteId) =>
          setConfirmState({ type: 'delete-note', noteId })
        }
      />

      {isElectron() && (
        <div className="win-controls no-drag">
          <button
            type="button"
            className="win-control-btn"
            onClick={handleMinimize}
            title="Minimize"
          >
            <Minus size={13} />
          </button>
          <button
            type="button"
            className="win-control-btn"
            onClick={handleMaximize}
            title="Maximize"
          >
            <Square size={11} />
          </button>
          <button
            type="button"
            className="win-control-btn close"
            onClick={handleClose}
            title="Close"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Toast Notification Stack (with 1-click Undo Delete) */}
      {toasts.length > 0 && (
        <div className="toast-stack no-drag">
          {toasts.map((t) => (
            <div key={t.id} className={`toast-item toast-${t.type}`}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {t.type === 'success' && <CheckCircle2 size={15} color="#22c55e" />}
                {t.type === 'error' && <AlertCircle size={15} color="#ef4444" />}
                {(t.type === 'info' || t.type === 'warning') && <Info size={15} color="var(--accent)" />}
                <span>{t.message}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {t.actionLabel && t.onAction && (
                  <button
                    type="button"
                    className="toast-action-btn"
                    onClick={() => {
                      t.onAction?.();
                      dismissToast(t.id);
                    }}
                  >
                    {t.actionLabel}
                  </button>
                )}
                <button type="button" className="icon-btn xs" onClick={() => dismissToast(t.id)}>
                  <X size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onOpenSettings={() => openSettings('general')}
      />

      {lockModalNoteId && (
        <LockNoteModal
          noteId={lockModalNoteId}
          onClose={() => setLockModalNoteId(null)}
        />
      )}

      <SettingsModal
        isOpen={isSettingsOpen}
        initialTab={settingsTab}
        onClose={() => setIsSettingsOpen(false)}
      />

      <ConfirmModal
        isOpen={!!confirmState}
        title={
          confirmState?.type === 'empty-trash'
            ? 'Empty Recently Deleted?'
            : confirmState?.type === 'delete-folder'
            ? `Delete "${confirmState.folderName}"?`
            : 'Delete Note Permanently?'
        }
        description={
          confirmState?.type === 'empty-trash'
            ? 'All notes in Trash will be removed. A recovery snapshot will still be kept in Preferences > Backups.'
            : confirmState?.type === 'delete-folder'
            ? 'This removes the folder. All notes inside it will be moved safely to your main Notes folder.'
            : 'This permanently deletes the selected note from Trash (a local safety snapshot is saved first).'
        }
        confirmLabel={
          confirmState?.type === 'delete-folder' ? 'Delete Folder' : 'Delete Forever'
        }
        danger
        onConfirm={() => {
          if (!confirmState) return;
          if (confirmState.type === 'delete-note') {
            permanentlyDeleteNote(confirmState.noteId);
          } else if (confirmState.type === 'empty-trash') {
            emptyTrash();
          } else if (confirmState.type === 'delete-folder') {
            deleteFolder(confirmState.folderId);
          }
        }}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <NotesProvider>
      <MainLayout />
    </NotesProvider>
  );
};

export default App;
