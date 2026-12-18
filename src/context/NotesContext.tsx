import React, { createContext, useContext, useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  Folder,
  Note,
  NotesDatabase,
  SidebarSelection,
  ThemeMode,
  NoteSortBy,
  SortDirection,
  ViewMode,
  AppSettings,
  CloudSyncSettings,
  ToastMessage,
} from '../types/note';
import { loadDatabase, saveDatabase, createManualSnapshot, checkForAppUpdates } from '../services/storage';
import { performCloudSync } from '../services/cloudSync';
import {
  encryptData,
  decryptData,
  createPasswordVerifier,
} from '../utils/crypto';
import { extractNoteMetadata } from '../utils/formatters';

interface NotesContextType {
  notes: Note[];
  folders: Folder[];
  settings: AppSettings;
  sidebarSelection: SidebarSelection;
  activeNoteId: string | null;
  activeNote: Note | null;
  searchQuery: string;
  isSidebarOpen: boolean;
  isNotesListOpen: boolean;
  isFocusMode: boolean;
  unlockedNotes: Record<string, string>;
  saveStatus: 'saved' | 'saving' | 'error';
  lastSavedAt: number | null;
  toasts: ToastMessage[];
  isSyncing: boolean;

  // Notifications & Flush
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  registerFlushEditor: (fn: (() => void) | null) => void;
  flushPendingEdits: () => void;

  // Navigation & selection
  setSidebarSelection: (selection: SidebarSelection) => void;
  setActiveNoteId: (id: string | null) => void;
  setSearchQuery: (query: string) => void;
  setIsSidebarOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  setIsNotesListOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  setIsFocusMode: (focus: boolean | ((prev: boolean) => boolean)) => void;
  toggleSidebar: () => void;
  toggleNotesList: () => void;
  toggleFocusMode: () => void;
  addTagToNote: (noteId: string, tag: string) => void;
  removeTagFromNote: (noteId: string, tag: string) => void;

  // Notes operations
  createNote: (folderId?: string) => Note;
  updateNoteContent: (noteId: string, contentHtml: string) => void;
  togglePin: (noteId: string) => void;
  deleteNote: (noteId: string) => void;
  restoreNote: (noteId: string) => void;
  permanentlyDeleteNote: (noteId: string) => void;
  emptyTrash: () => void;
  moveNoteToFolder: (noteId: string, folderId: string) => void;
  duplicateNote: (noteId: string) => Note | null;

  // Lock & Security
  lockNote: (noteId: string, password: string, hint?: string) => Promise<boolean>;
  unlockNote: (noteId: string, password: string) => Promise<boolean>;
  removeNoteLock: (noteId: string, password: string) => Promise<boolean>;
  isMasterPasswordSet: boolean;

  // Folder & Subfolder operations
  createFolder: (name: string, parentId?: string | null) => Folder;
  renameFolder: (folderId: string, newName: string) => void;
  deleteFolder: (folderId: string) => void;
  toggleFolderExpanded: (folderId: string) => void;

  // Settings, Backups & Cloud Sync
  setTheme: (theme: ThemeMode) => void;
  setSortBy: (sortBy: NoteSortBy, sortDirection?: SortDirection) => void;
  setViewMode: (mode: ViewMode) => void;
  updateCloudSync: (patch: Partial<CloudSyncSettings>) => void;
  syncNow: (silent?: boolean) => Promise<boolean>;
  applyDatabaseRestore: (db: NotesDatabase) => void;
  takeManualSnapshot: () => Promise<boolean>;
  getCurrentDatabase: () => NotesDatabase;

  // Filtered & grouped notes
  filteredNotes: Note[];
  pinnedNotes: Note[];
  unpinnedNotes: Note[];
  tags: { tag: string; count: number }[];
  noteCounts: {
    all: number;
    pinned: number;
    quickNotes: number;
    trash: number;
    byFolder: Record<string, number>;
  };
}

const NotesContext = createContext<NotesContextType | null>(null);

export const NotesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dbLoaded, setDbLoaded] = useState(false);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [deletedFolderIds, setDeletedFolderIds] = useState<Record<string, number>>({});
  const [permanentlyDeletedNoteIds, setPermanentlyDeletedNoteIds] = useState<Record<string, number>>({});
  const [settings, setSettings] = useState<AppSettings>({
    theme: 'system',
    sortBy: 'updatedAt',
    sortDirection: 'desc',
    viewMode: 'list',
    lockVerifier: null,
    lockHint: '',
    cloudSync: {
      provider: 'none',
      autoSync: true,
      lastSyncedAt: null,
      lastSyncStatus: 'idle',
    },
  });

  const [sidebarSelection, setSidebarSelection] = useState<SidebarSelection>({ type: 'all' });
  const [activeNoteId, setActiveNoteIdState] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isNotesListOpen, setIsNotesListOpen] = useState(true);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [unlockedNotes, setUnlockedNotes] = useState<Record<string, string>>({});
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);

  const flushEditorRef = useRef<(() => void) | null>(null);
  const dbSnapshotRef = useRef<NotesDatabase | null>(null);
  const dbLoadedRef = useRef(false);
  const hasDirtyCloudChangesRef = useRef(false);

  const persistSnapshotNow = useCallback((nextDb: NotesDatabase) => {
    dbSnapshotRef.current = nextDb;
    hasDirtyCloudChangesRef.current = true;
    if (!dbLoadedRef.current) return Promise.resolve(false);
    setSaveStatus('saving');
    return saveDatabase(nextDb).then((ok) => {
      if (ok) {
        setSaveStatus('saved');
        setLastSavedAt(Date.now());
      } else {
        setSaveStatus('error');
      }
      return ok;
    });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, toast.actionLabel ? 6500 : 3500);
    },
    [dismissToast]
  );

  const registerFlushEditor = useCallback((fn: (() => void) | null) => {
    flushEditorRef.current = fn;
  }, []);

  const flushPendingEdits = useCallback(() => {
    if (flushEditorRef.current) {
      try {
        flushEditorRef.current();
      } catch {}
    }
  }, []);

  // Safe wrapper to switch notes ONLY after flushing pending editor edits!
  const setActiveNoteId = useCallback(
    (id: string | null) => {
      flushPendingEdits();
      setActiveNoteIdState(id);
    },
    [flushPendingEdits]
  );

  // Initial load with corruption-recovery notification
  useEffect(() => {
    loadDatabase().then((db) => {
      const initialFolders =
        db.folders && db.folders.length > 0
          ? db.folders
          : [
              { id: 'notes-default', name: 'Notes', parentId: null, isExpanded: true, createdAt: Date.now(), order: 0 },
            ];

      const validFolderIds = new Set(initialFolders.map((f) => f.id));
      const fallbackFolderId = initialFolders[0]?.id || 'notes-default';
      const sanitizedNotes = (db.notes || []).map((n) => {
        if (n.folderId !== 'quick-notes' && !validFolderIds.has(n.folderId)) {
          return { ...n, folderId: fallbackFolderId };
        }
        return n;
      });

      const loadedSettings = db.settings || ({} as Partial<AppSettings>);
      const normalizedSettings: AppSettings = {
        theme: loadedSettings.theme || 'system',
        sortBy: loadedSettings.sortBy || 'updatedAt',
        sortDirection: loadedSettings.sortDirection || 'desc',
        viewMode: loadedSettings.viewMode || 'list',
        lockVerifier: loadedSettings.lockVerifier ?? null,
        lockHint: loadedSettings.lockHint || '',
        cloudSync: {
          provider: loadedSettings.cloudSync?.provider || 'none',
          folderPath: loadedSettings.cloudSync?.folderPath,
          githubToken: loadedSettings.cloudSync?.githubToken,
          gistId: loadedSettings.cloudSync?.gistId,
          autoSync: loadedSettings.cloudSync?.autoSync ?? true,
          lastSyncedAt: loadedSettings.cloudSync?.lastSyncedAt ?? null,
          lastSyncStatus: loadedSettings.cloudSync?.lastSyncStatus || 'idle',
          lastSyncError: loadedSettings.cloudSync?.lastSyncError ?? null,
        },
      };

      const initialSnapshot: NotesDatabase = {
        version: 2,
        folders: initialFolders,
        notes: sanitizedNotes,
        settings: normalizedSettings,
        deletedFolderIds: db.deletedFolderIds || {},
        permanentlyDeletedNoteIds: db.permanentlyDeletedNoteIds || {},
      };
      dbSnapshotRef.current = initialSnapshot;
      dbLoadedRef.current = true;

      setFolders(initialFolders);
      setNotes(sanitizedNotes);
      setDeletedFolderIds(initialSnapshot.deletedFolderIds || {});
      setPermanentlyDeletedNoteIds(initialSnapshot.permanentlyDeletedNoteIds || {});
      setSettings(normalizedSettings);

      if (db.notes && db.notes.length > 0) {
        const firstActive = db.notes.find((n) => !n.isDeleted);
        if (firstActive) {
          setActiveNoteIdState(firstActive.id);
        }
      }

      if (db._recoveredFrom) {
        addToast({
          type: 'warning',
          message: `Recovered your notes safely from backup (${db._recoveredFrom}).`,
        });
      }

      setDbLoaded(true);
    });
  }, [addToast]);

  // Theme synchronization
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    function applyTheme() {
      const isDark =
        settings.theme === 'dark' || (settings.theme === 'system' && media.matches);
      if (isDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    }

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [settings.theme]);

  const getCurrentDatabase = useCallback((): NotesDatabase => {
    return {
      version: 2,
      folders,
      notes,
      settings,
      deletedFolderIds,
      permanentlyDeletedNoteIds,
    };
  }, [folders, notes, settings, deletedFolderIds, permanentlyDeletedNoteIds]);

  // Persist atomically whenever DB changes
  useEffect(() => {
    if (!dbLoaded) return;
    const currentDb: NotesDatabase = {
      version: 2,
      folders,
      notes,
      settings,
      deletedFolderIds,
      permanentlyDeletedNoteIds,
    };
    dbSnapshotRef.current = currentDb;
    hasDirtyCloudChangesRef.current = true;

    setSaveStatus('saving');
    saveDatabase(currentDb).then((ok) => {
      if (ok) {
        setSaveStatus('saved');
        setLastSavedAt(Date.now());
      } else {
        setSaveStatus('error');
      }
    });
  }, [folders, notes, settings, deletedFolderIds, permanentlyDeletedNoteIds, dbLoaded]);

  // Flush pending editor changes before window closes / loses focus
  useEffect(() => {
    const flushAndSave = async () => {
      flushPendingEdits();
      if (dbLoadedRef.current && dbSnapshotRef.current) {
        await saveDatabase(dbSnapshotRef.current);
      }
    };

    const handleBeforeUnload = () => {
      void flushAndSave();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushAndSave();
      }
    };

    const unsubMainFlush = window.electronAPI?.onFlushBeforeClose
      ? window.electronAPI.onFlushBeforeClose(flushAndSave)
      : () => {};

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('blur', flushPendingEdits);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      unsubMainFlush();
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('blur', flushPendingEdits);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [flushPendingEdits]);

  // Subtle startup check for newer GitHub Releases
  useEffect(() => {
    if (!dbLoaded) return;
    const timer = setTimeout(() => {
      checkForAppUpdates().then((res) => {
        if (res.hasUpdate) {
          addToast({
            type: 'info',
            message: `Vector Notes v${res.latestVersion} is available! Open Settings → About to update.`,
          });
        }
      });
    }, 4500);
    return () => clearTimeout(timer);
  }, [dbLoaded, addToast]);

  const activeNote = useMemo(() => {
    return notes.find((n) => n.id === activeNoteId) || null;
  }, [notes, activeNoteId]);

  // Folder counts (including nested subfolders so counts match what clicking each folder displays)
  const noteCounts = useMemo(() => {
    const nonDeleted = notes.filter((n) => !n.isDeleted);
    const trash = notes.filter((n) => n.isDeleted).length;
    const pinned = nonDeleted.filter((n) => n.isPinned).length;
    const directCounts: Record<string, number> = {};

    nonDeleted.forEach((n) => {
      directCounts[n.folderId] = (directCounts[n.folderId] || 0) + 1;
    });

    const byFolder: Record<string, number> = {};
    folders.forEach((folder) => {
      const ids = new Set<string>([folder.id]);
      let added = true;
      while (added) {
        added = false;
        for (const f of folders) {
          if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
            ids.add(f.id);
            added = true;
          }
        }
      }
      let total = 0;
      ids.forEach((id) => {
        total += directCounts[id] || 0;
      });
      byFolder[folder.id] = total;
    });

    return {
      all: nonDeleted.length,
      pinned,
      quickNotes: nonDeleted.filter((n) => n.folderId === 'quick-notes').length,
      trash,
      byFolder,
    };
  }, [notes, folders]);

  const tags = useMemo(() => {
    const counts: Record<string, number> = {};
    notes
      .filter((n) => !n.isDeleted)
      .forEach((n) => {
        n.tags?.forEach((t) => {
          counts[t] = (counts[t] || 0) + 1;
        });
      });
    return Object.entries(counts)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    let result = notes;

    if (sidebarSelection.type === 'trash') {
      result = result.filter((n) => n.isDeleted);
    } else {
      result = result.filter((n) => !n.isDeleted);
      if (sidebarSelection.type === 'pinned') {
        result = result.filter((n) => n.isPinned);
      } else if (sidebarSelection.type === 'quick-notes') {
        result = result.filter((n) => n.folderId === 'quick-notes');
      } else if (sidebarSelection.type === 'folder') {
        const targetFolderId = sidebarSelection.folderId;
        const subfolderIds = new Set<string>([targetFolderId]);

        let addedNew = true;
        while (addedNew) {
          addedNew = false;
          for (const f of folders) {
            if (f.parentId && subfolderIds.has(f.parentId) && !subfolderIds.has(f.id)) {
              subfolderIds.add(f.id);
              addedNew = true;
            }
          }
        }
        result = result.filter((n) => subfolderIds.has(n.folderId));
      } else if (sidebarSelection.type === 'tag') {
        result = result.filter((n) => n.tags?.includes(sidebarSelection.tag));
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((n) => {
        const titleMatch = n.title.toLowerCase().includes(q);
        const snippetMatch = n.snippet.toLowerCase().includes(q);
        const tagMatch = n.tags?.some((t) => t.toLowerCase().includes(q));
        return titleMatch || snippetMatch || tagMatch;
      });
    }

    result = [...result].sort((a, b) => {
      let comparison = 0;
      if (settings.sortBy === 'title') {
        comparison = (a.title || '').localeCompare(b.title || '');
      } else if (settings.sortBy === 'createdAt') {
        comparison = a.createdAt - b.createdAt;
      } else {
        comparison = a.updatedAt - b.updatedAt;
      }
      return settings.sortDirection === 'asc' ? comparison : -comparison;
    });

    return result;
  }, [notes, sidebarSelection, searchQuery, settings.sortBy, settings.sortDirection, folders]);

  const pinnedNotes = useMemo(() => {
    return filteredNotes.filter((n) => n.isPinned);
  }, [filteredNotes]);

  const unpinnedNotes = useMemo(() => {
    return filteredNotes.filter((n) => !n.isPinned);
  }, [filteredNotes]);

  // Keep activeNoteId automatically aligned with the active view/folder/trash/tag
  useEffect(() => {
    if (!dbLoaded) return;
    const activeStillVisible = activeNoteId && filteredNotes.some((n) => n.id === activeNoteId);
    if (!activeStillVisible) {
      setActiveNoteIdState(filteredNotes[0]?.id || null);
    }
  }, [dbLoaded, filteredNotes, activeNoteId]);

  // Actions
  const createNote = useCallback(
    (folderId?: string): Note => {
      flushPendingEdits();

      let targetFolderId = folderId;
      if (!targetFolderId) {
        if (sidebarSelection.type === 'folder') {
          targetFolderId = sidebarSelection.folderId;
        } else if (sidebarSelection.type === 'quick-notes') {
          targetFolderId = 'quick-notes';
        } else {
          targetFolderId = folders[0]?.id || 'notes-default';
        }
      }

      if (sidebarSelection.type === 'trash') {
        setSidebarSelection({ type: 'all' });
      }

      setSearchQuery('');

      const now = Date.now();
      const autoTags = sidebarSelection.type === 'tag' ? [sidebarSelection.tag] : [];
      const autoPin = sidebarSelection.type === 'pinned';

      const newNote: Note = {
        id: `note-${now}-${Math.random().toString(36).substring(2, 7)}`,
        folderId: targetFolderId,
        title: 'New Note',
        snippet: 'No additional text',
        contentHtml: '<h1>New Note</h1><p></p>',
        isPinned: autoPin,
        isDeleted: false,
        deletedAt: null,
        isLocked: false,
        tags: autoTags,
        thumbnail: null,
        createdAt: now,
        updatedAt: now,
      };

      if (dbSnapshotRef.current) {
        const nextDb: NotesDatabase = {
          ...dbSnapshotRef.current,
          notes: [newNote, ...dbSnapshotRef.current.notes],
        };
        persistSnapshotNow(nextDb);
        setNotes(nextDb.notes);
      } else {
        setNotes((prev) => [newNote, ...prev]);
      }
      setActiveNoteIdState(newNote.id);
      return newNote;
    },
    [folders, sidebarSelection, flushPendingEdits, persistSnapshotNow]
  );

  const duplicateNote = useCallback(
    (noteId: string): Note | null => {
      flushPendingEdits();
      const source = notes.find((n) => n.id === noteId);
      if (!source || source.isLocked) return null;

      const now = Date.now();
      const copy: Note = {
        ...source,
        id: `note-${now}-${Math.random().toString(36).substring(2, 7)}`,
        title: `${source.title || 'Note'} (Copy)`,
        isPinned: false,
        isDeleted: false,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      setNotes((prev) => [copy, ...prev]);
      setActiveNoteIdState(copy.id);
      addToast({ type: 'success', message: 'Note duplicated' });
      return copy;
    },
    [notes, flushPendingEdits, addToast]
  );

  const updateNoteContent = useCallback(
    (noteId: string, contentHtml: string) => {
      const meta = extractNoteMetadata(contentHtml);
      const now = Date.now();

      const applyToList = (list: Note[]) =>
        list.map((n) => {
          if (n.id !== noteId) return n;
          const mergedTags = Array.from(new Set([...(n.tags || []), ...meta.tags]));
          return {
            ...n,
            title: meta.title,
            snippet: meta.snippet,
            tags: mergedTags,
            thumbnail: meta.thumbnail,
            contentHtml: n.isLocked ? n.contentHtml : contentHtml,
            updatedAt: now,
          };
        });

      if (dbSnapshotRef.current) {
        const nextNotes = applyToList(dbSnapshotRef.current.notes);
        const nextDb: NotesDatabase = { ...dbSnapshotRef.current, notes: nextNotes };
        persistSnapshotNow(nextDb);
        setNotes(nextNotes);
      } else {
        setNotes(applyToList);
      }

      setUnlockedNotes((prev) => {
        if (prev[noteId] !== undefined) {
          return { ...prev, [noteId]: contentHtml };
        }
        return prev;
      });
    },
    [persistSnapshotNow]
  );

  const addTagToNote = useCallback((noteId: string, rawTag: string) => {
    const clean = rawTag.trim().toLowerCase().replace(/^#+/, '').replace(/\s+/g, '-');
    if (!clean) return;

    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId) return n;
        const currentTags = n.tags || [];
        if (currentTags.includes(clean)) return n;
        return {
          ...n,
          tags: [...currentTags, clean],
          updatedAt: Date.now(),
        };
      })
    );
  }, []);

  const removeTagFromNote = useCallback((noteId: string, rawTag: string) => {
    const clean = rawTag.trim().toLowerCase().replace(/^#+/, '');
    setNotes((prev) =>
      prev.map((n) => {
        if (n.id !== noteId) return n;
        return {
          ...n,
          tags: (n.tags || []).filter((t) => t.toLowerCase() !== clean),
          updatedAt: Date.now(),
        };
      })
    );
  }, []);

  const toggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => !prev);
  }, []);

  const toggleNotesList = useCallback(() => {
    setIsNotesListOpen((prev) => !prev);
  }, []);

  const toggleFocusMode = useCallback(() => {
    setIsFocusMode((prev) => !prev);
  }, []);

  const togglePin = useCallback((noteId: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === noteId ? { ...n, isPinned: !n.isPinned, updatedAt: Date.now() } : n))
    );
  }, []);

  const restoreNote = useCallback(
    (noteId: string) => {
      const validFolderIds = new Set(folders.map((f) => f.id));
      const fallbackFolderId = folders[0]?.id || 'notes-default';
      setNotes((prev) =>
        prev.map((n) => {
          if (n.id !== noteId) return n;
          const safeFolderId =
            n.folderId === 'quick-notes' || validFolderIds.has(n.folderId)
              ? n.folderId
              : fallbackFolderId;
          return {
            ...n,
            folderId: safeFolderId,
            isDeleted: false,
            deletedAt: null,
            updatedAt: Date.now(),
          };
        })
      );
      if (sidebarSelection.type === 'trash') {
        setSidebarSelection({ type: 'all' });
      }
      setActiveNoteIdState(noteId);
      addToast({ type: 'success', message: 'Note restored' });
    },
    [folders, sidebarSelection.type, addToast]
  );

  const deleteNote = useCallback(
    (noteId: string) => {
      flushPendingEdits();
      const target = notes.find((n) => n.id === noteId);
      if (!target) return;

      const now = Date.now();
      const remainingInView = filteredNotes.filter((n) => n.id !== noteId);
      const nextActiveId = remainingInView[0]?.id || null;

      if (target.isDeleted) {
        if (dbSnapshotRef.current) {
          createManualSnapshot(dbSnapshotRef.current);
        }
        setNotes((prev) => prev.filter((n) => n.id !== noteId));
        setPermanentlyDeletedNoteIds((old) => ({ ...old, [noteId]: now }));
        if (activeNoteId === noteId) {
          setActiveNoteIdState(nextActiveId);
        }
        addToast({ type: 'info', message: 'Note permanently deleted' });
        return;
      }

      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteId ? { ...n, isDeleted: true, deletedAt: now, updatedAt: now } : n
        )
      );

      if (activeNoteId === noteId) {
        setActiveNoteIdState(nextActiveId);
      }

      addToast({
        type: 'info',
        message: 'Moved to Recently Deleted',
        actionLabel: 'Undo',
        onAction: () => {
          setNotes((prev) =>
            prev.map((n) =>
              n.id === noteId ? { ...n, isDeleted: false, deletedAt: null, updatedAt: Date.now() } : n
            )
          );
          setActiveNoteIdState(noteId);
        },
      });
    },
    [notes, filteredNotes, activeNoteId, flushPendingEdits, addToast]
  );

  const permanentlyDeleteNote = useCallback(
    (noteId: string) => {
      flushPendingEdits();
      const now = Date.now();
      if (dbSnapshotRef.current) {
        createManualSnapshot(dbSnapshotRef.current);
      }
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      setPermanentlyDeletedNoteIds((prev) => ({ ...prev, [noteId]: now }));
      setActiveNoteIdState((curr) => (curr === noteId ? null : curr));
      addToast({ type: 'info', message: 'Note permanently deleted (snapshot saved in Backups)' });
    },
    [flushPendingEdits, addToast]
  );

  const emptyTrash = useCallback(() => {
    const now = Date.now();
    if (dbSnapshotRef.current) {
      createManualSnapshot(dbSnapshotRef.current);
    }
    const deletedMap: Record<string, number> = {};
    notes.forEach((n) => {
      if (n.isDeleted) deletedMap[n.id] = now;
    });
    setPermanentlyDeletedNoteIds((prev) => ({ ...prev, ...deletedMap }));
    setNotes((prev) => prev.filter((n) => !n.isDeleted));
    if (sidebarSelection.type === 'trash') {
      setActiveNoteIdState(null);
    }
    addToast({ type: 'info', message: 'Trash emptied (safety snapshot saved)' });
  }, [notes, sidebarSelection, addToast]);

  const moveNoteToFolder = useCallback(
    (noteId: string, folderId: string) => {
      flushPendingEdits();
      const now = Date.now();
      const applyMove = (list: Note[]) =>
        list.map((n) => (n.id === noteId ? { ...n, folderId, isDeleted: false, deletedAt: null, updatedAt: now } : n));
      if (dbSnapshotRef.current) {
        const nextNotes = applyMove(dbSnapshotRef.current.notes);
        persistSnapshotNow({ ...dbSnapshotRef.current, notes: nextNotes });
        setNotes(nextNotes);
      } else {
        setNotes(applyMove);
      }
      addToast({ type: 'success', message: 'Note moved to folder' });
    },
    [flushPendingEdits, persistSnapshotNow, addToast]
  );

  // Lock and security
  const lockNote = useCallback(
    async (noteId: string, password: string, hint?: string): Promise<boolean> => {
      flushPendingEdits();
      const note = notes.find((n) => n.id === noteId);
      if (!note) return false;

      const rawHtml = unlockedNotes[noteId] ?? note.contentHtml;
      const encrypted = await encryptData(rawHtml, password);

      let verifier = settings.lockVerifier;
      if (!verifier) {
        verifier = await createPasswordVerifier(password);
      }

      setSettings((prev) => ({
        ...prev,
        lockVerifier: verifier,
        lockHint: hint || prev.lockHint,
      }));

      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteId
            ? {
                ...n,
                isLocked: true,
                encryptedPayload: encrypted,
                contentHtml: '',
                updatedAt: Date.now(),
              }
            : n
        )
      );

      setUnlockedNotes((prev) => ({ ...prev, [noteId]: rawHtml }));
      return true;
    },
    [notes, unlockedNotes, settings.lockVerifier, flushPendingEdits]
  );

  const unlockNote = useCallback(
    async (noteId: string, password: string): Promise<boolean> => {
      const note = notes.find((n) => n.id === noteId);
      if (!note || !note.encryptedPayload) return false;

      try {
        const decryptedHtml = await decryptData(note.encryptedPayload, password);
        setUnlockedNotes((prev) => ({ ...prev, [noteId]: decryptedHtml }));
        return true;
      } catch {
        return false;
      }
    },
    [notes]
  );

  const removeNoteLock = useCallback(
    async (noteId: string, password: string): Promise<boolean> => {
      const note = notes.find((n) => n.id === noteId);
      if (!note || !note.encryptedPayload) return false;

      try {
        const decryptedHtml = await decryptData(note.encryptedPayload, password);
        setNotes((prev) =>
          prev.map((n) =>
            n.id === noteId
              ? {
                  ...n,
                  isLocked: false,
                  encryptedPayload: null,
                  contentHtml: decryptedHtml,
                  updatedAt: Date.now(),
                }
              : n
          )
        );
        setUnlockedNotes((prev) => {
          const next = { ...prev };
          delete next[noteId];
          return next;
        });
        return true;
      } catch {
        return false;
      }
    },
    [notes]
  );

  // Folder & Subfolder operations
  const createFolder = useCallback(
    (name: string, parentId?: string | null): Folder => {
      const newFolder: Folder = {
        id: `folder-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: name.trim() || 'New Folder',
        parentId: parentId || null,
        isExpanded: true,
        createdAt: Date.now(),
        order: Date.now(),
      };
      if (dbSnapshotRef.current) {
        const nextFolders = [...dbSnapshotRef.current.folders, newFolder];
        persistSnapshotNow({ ...dbSnapshotRef.current, folders: nextFolders });
        setFolders(nextFolders);
      } else {
        setFolders((prev) => [...prev, newFolder]);
      }
      return newFolder;
    },
    [persistSnapshotNow]
  );

  const renameFolder = useCallback((folderId: string, newName: string) => {
    setFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, name: newName.trim() } : f))
    );
  }, []);

  const toggleFolderExpanded = useCallback((folderId: string) => {
    setFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, isExpanded: !f.isExpanded } : f))
    );
  }, []);

  const deleteFolder = useCallback(
    (folderId: string) => {
      const fallbackId = folders.find((f) => f.id !== folderId && !f.parentId)?.id || 'notes-default';

      // Collect all descendant folder IDs safely
      const doomedIds = new Set<string>([folderId]);
      let added = true;
      while (added) {
        added = false;
        for (const f of folders) {
          if (f.parentId && doomedIds.has(f.parentId) && !doomedIds.has(f.id)) {
            doomedIds.add(f.id);
            added = true;
          }
        }
      }

      const now = Date.now();
      const deletedMap: Record<string, number> = {};
      doomedIds.forEach((id) => {
        deletedMap[id] = now;
      });
      setDeletedFolderIds((prev) => ({ ...prev, ...deletedMap }));

      setNotes((prev) =>
        prev.map((n) => (doomedIds.has(n.folderId) ? { ...n, folderId: fallbackId, updatedAt: now } : n))
      );
      setFolders((prev) => prev.filter((f) => !doomedIds.has(f.id)));
      if (sidebarSelection.type === 'folder' && doomedIds.has(sidebarSelection.folderId)) {
        setSidebarSelection({ type: 'all' });
      }
      addToast({ type: 'info', message: 'Folder removed (notes moved safely)' });
    },
    [folders, sidebarSelection, addToast]
  );

  const setTheme = useCallback((theme: ThemeMode) => {
    setSettings((prev) => ({ ...prev, theme }));
  }, []);

  const setSortBy = useCallback(
    (sortBy: NoteSortBy, sortDirection?: SortDirection) => {
      setSettings((prev) => ({
        ...prev,
        sortBy,
        sortDirection: sortDirection ?? (sortBy === 'title' ? 'asc' : 'desc'),
      }));
    },
    []
  );

  const setViewMode = useCallback((viewMode: ViewMode) => {
    setSettings((prev) => ({ ...prev, viewMode }));
  }, []);

  const updateCloudSync = useCallback((patch: Partial<CloudSyncSettings>) => {
    setSettings((prev) => ({
      ...prev,
      cloudSync: {
        provider: 'none',
        autoSync: true,
        ...(prev.cloudSync || {}),
        ...patch,
      },
    }));
  }, []);

  const applyDatabaseRestore = useCallback(
    (db: NotesDatabase) => {
      flushPendingEdits();
      setFolders(db.folders || []);
      setNotes(db.notes || []);
      setDeletedFolderIds(db.deletedFolderIds || {});
      setPermanentlyDeletedNoteIds(db.permanentlyDeletedNoteIds || {});
      if (db.settings) {
        setSettings((prev) => ({
          ...prev,
          ...db.settings,
          cloudSync: prev.cloudSync,
        }));
      }
      const firstActive = (db.notes || []).find((n) => !n.isDeleted);
      setActiveNoteIdState(firstActive?.id || null);
      addToast({ type: 'success', message: 'Backup restored successfully!' });
    },
    [flushPendingEdits, addToast]
  );

  const takeManualSnapshot = useCallback(async (): Promise<boolean> => {
    flushPendingEdits();
    const ok = await createManualSnapshot(getCurrentDatabase());
    if (ok) {
      addToast({ type: 'success', message: 'Backup snapshot created!' });
    }
    return ok;
  }, [flushPendingEdits, getCurrentDatabase, addToast]);

  const syncNow = useCallback(
    async (silent = false): Promise<boolean> => {
      flushPendingEdits();
      const cloudConfig = settings.cloudSync;
      if (!cloudConfig || cloudConfig.provider === 'none') {
        return false;
      }

      if (isSyncing) return false;
      setIsSyncing(true);
      updateCloudSync({ lastSyncStatus: 'syncing', lastSyncError: null });

      try {
        const localDb = getCurrentDatabase();
        const { mergedDb, gistId } = await performCloudSync(localDb, cloudConfig);

        setFolders(mergedDb.folders);
        setNotes(mergedDb.notes);
        setDeletedFolderIds(mergedDb.deletedFolderIds || {});
        setPermanentlyDeletedNoteIds(mergedDb.permanentlyDeletedNoteIds || {});
        hasDirtyCloudChangesRef.current = false;

        updateCloudSync({
          ...(gistId ? { gistId } : {}),
          lastSyncedAt: Date.now(),
          lastSyncStatus: 'synced',
          lastSyncError: null,
        });

        if (!silent) {
          addToast({ type: 'success', message: 'Cloud Sync complete!' });
        }
        return true;
      } catch (err: any) {
        const msg = err?.message || 'Cloud sync failed';
        updateCloudSync({
          lastSyncStatus: 'error',
          lastSyncError: msg,
        });
        if (!silent) {
          addToast({ type: 'error', message: msg });
        }
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [flushPendingEdits, settings.cloudSync, isSyncing, getCurrentDatabase, updateCloudSync, addToast]
  );

  // Automatic background cloud sync (startup + interval when dirty)
  useEffect(() => {
    if (!dbLoaded) return;
    const cs = settings.cloudSync;
    if (!cs || cs.provider === 'none' || cs.autoSync === false) return;

    const startupTimer = setTimeout(() => {
      syncNow(true);
    }, 3500);

    const interval = setInterval(() => {
      if (hasDirtyCloudChangesRef.current) {
        syncNow(true);
      }
    }, 45000);

    return () => {
      clearTimeout(startupTimer);
      clearInterval(interval);
    };
  }, [dbLoaded, settings.cloudSync?.provider, settings.cloudSync?.autoSync]);

  return (
    <NotesContext.Provider
      value={{
        notes,
        folders,
        settings,
        sidebarSelection,
        activeNoteId,
        activeNote,
        searchQuery,
        isSidebarOpen,
        isNotesListOpen,
        isFocusMode,
        unlockedNotes,
        saveStatus,
        lastSavedAt,
        toasts,
        isSyncing,
        addToast,
        dismissToast,
        registerFlushEditor,
        flushPendingEdits,
        setSidebarSelection,
        setActiveNoteId,
        setSearchQuery,
        setIsSidebarOpen,
        setIsNotesListOpen,
        setIsFocusMode,
        toggleSidebar,
        toggleNotesList,
        toggleFocusMode,
        addTagToNote,
        removeTagFromNote,
        createNote,
        updateNoteContent,
        togglePin,
        deleteNote,
        restoreNote,
        permanentlyDeleteNote,
        emptyTrash,
        moveNoteToFolder,
        duplicateNote,
        lockNote,
        unlockNote,
        removeNoteLock,
        isMasterPasswordSet: !!settings.lockVerifier,
        createFolder,
        renameFolder,
        deleteFolder,
        toggleFolderExpanded,
        setTheme,
        setSortBy,
        setViewMode,
        updateCloudSync,
        syncNow,
        applyDatabaseRestore,
        takeManualSnapshot,
        getCurrentDatabase,
        filteredNotes,
        pinnedNotes,
        unpinnedNotes,
        tags,
        noteCounts,
      }}
    >
      {children}
    </NotesContext.Provider>
  );
};

export function useNotes(): NotesContextType {
  const ctx = useContext(NotesContext);
  if (!ctx) throw new Error('useNotes must be used within NotesProvider');
  return ctx;
}
