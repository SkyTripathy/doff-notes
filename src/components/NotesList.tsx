import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  X,
  Pin,
  Lock,
  LayoutGrid,
  List as ListIcon,
  Trash2,
  FolderInput,
  SquarePen,
  Hash,
  PanelLeftOpen,
  Columns2,
  RotateCcw,
  MoreHorizontal,
  Check,
} from 'lucide-react';
import { useNotes } from '../context/NotesContext';
import { Note, NoteSortBy } from '../types/note';
import { formatNoteDate } from '../utils/formatters';

interface NotesListProps {
  onOpenLockModal: (noteId: string) => void;
  onConfirmPermanentDelete: (noteId: string) => void;
  onConfirmEmptyTrash: () => void;
}

export const NotesList: React.FC<NotesListProps> = ({
  onOpenLockModal,
  onConfirmPermanentDelete,
  onConfirmEmptyTrash,
}) => {
  const {
    filteredNotes,
    pinnedNotes,
    unpinnedNotes,
    activeNoteId,
    setActiveNoteId,
    createNote,
    searchQuery,
    setSearchQuery,
    settings,
    setViewMode,
    setSortBy,
    togglePin,
    deleteNote,
    restoreNote,
    moveNoteToFolder,
    folders,
    sidebarSelection,
    setSidebarSelection,
    isSidebarOpen,
    toggleSidebar,
    toggleNotesList,
  } = useNotes();

  const [contextMenuNoteId, setContextMenuNoteId] = useState<string | null>(null);
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
  const headerMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(e.target as Node)) {
        setIsHeaderMenuOpen(false);
      }
      setContextMenuNoteId(null);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const isTrash = sidebarSelection.type === 'trash';

  const currentHeadingLabel = React.useMemo(() => {
    if (sidebarSelection.type === 'all') return 'All Notes';
    if (sidebarSelection.type === 'pinned') return 'Pinned';
    if (sidebarSelection.type === 'quick-notes') return 'Quick Notes';
    if (sidebarSelection.type === 'trash') return 'Recently Deleted';
    if (sidebarSelection.type === 'tag') return `#${sidebarSelection.tag}`;
    if (sidebarSelection.type === 'folder') {
      return folders.find((f) => f.id === sidebarSelection.folderId)?.name || 'Folder';
    }
    return 'Notes';
  }, [sidebarSelection, folders]);

  const groupedUnpinned = React.useMemo(() => {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);

    const prev7Days: Note[] = [];
    const prev30Days: Note[] = [];
    const older: Record<string, Note[]> = {};

    unpinnedNotes.forEach((n) => {
      const d = new Date(n.updatedAt);
      if (d >= sevenDaysAgo) prev7Days.push(n);
      else if (d >= thirtyDaysAgo) prev30Days.push(n);
      else {
        const year = d.getFullYear().toString();
        if (!older[year]) older[year] = [];
        older[year].push(n);
      }
    });

    return { prev7Days, prev30Days, older };
  }, [unpinnedNotes]);

  const handleSortOption = (field: NoteSortBy) => {
    setSortBy(field);
    setIsHeaderMenuOpen(false);
  };

  const renderGalleryCard = (note: Note) => {
    const isActive = activeNoteId === note.id;
    return (
      <div
        key={note.id}
        className={`gallery-card ${isActive ? 'active' : ''}`}
        draggable={!isTrash}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/vector-note-id', note.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onClick={() => setActiveNoteId(note.id)}
      >
        <div className="gallery-card-preview">
          {note.isLocked ? (
            <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Lock size={20} color="var(--accent)" />
            </div>
          ) : note.thumbnail ? (
            <img
              src={note.thumbnail}
              alt=""
              style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '6px' }}
            />
          ) : (
            <div style={{ lineHeight: 1.45, color: 'var(--text-secondary)' }}>
              {note.snippet || 'No additional text'}
            </div>
          )}
        </div>
        <div className="gallery-card-info">
          <div style={{ fontSize: '12px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {note.title || 'New Note'}
          </div>
          <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {formatNoteDate(note.updatedAt)}
          </div>
        </div>
      </div>
    );
  };

  const renderNoteCard = (note: Note) => {
    const isActive = activeNoteId === note.id;

    return (
      <div
        key={note.id}
        className={`note-card ${isActive ? 'active' : ''}`}
        draggable={!isTrash}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/vector-note-id', note.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onClick={() => setActiveNoteId(note.id)}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setContextMenuNoteId(note.id);
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="note-card-title">
              {note.isPinned && <Pin size={10} color="var(--accent)" fill="var(--accent)" style={{ flexShrink: 0 }} />}
              {note.isLocked && <Lock size={10} color="var(--accent)" style={{ flexShrink: 0 }} />}
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {note.title || 'New Note'}
              </span>
            </div>

            <div className="note-card-meta">
              <span className="note-card-date">{formatNoteDate(note.updatedAt)}</span>
              <span className="note-card-snippet">
                {note.isLocked ? 'Locked note' : note.snippet || 'No additional text'}
              </span>
            </div>

            {note.tags && note.tags.length > 0 && (
              <div className="note-tags">
                {note.tags.slice(0, 2).map((t) => (
                  <span
                    key={t}
                    className="tag-pill"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSidebarSelection({ type: 'tag', tag: t });
                    }}
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
            <div className="note-hover-actions" onClick={(e) => e.stopPropagation()}>
              {isTrash ? (
                <button
                  type="button"
                  className="icon-btn xs"
                  onClick={() => restoreNote(note.id)}
                  title="Restore"
                >
                  <RotateCcw size={12} />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="icon-btn xs"
                    onClick={() => togglePin(note.id)}
                    title={note.isPinned ? 'Unpin' : 'Pin'}
                  >
                    <Pin size={11} color={note.isPinned ? 'var(--accent)' : undefined} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn xs"
                    onClick={() => deleteNote(note.id)}
                    title="Move to Trash"
                  >
                    <Trash2 size={11} />
                  </button>
                </>
              )}
            </div>

            {note.thumbnail && (
              <img
                src={note.thumbnail}
                alt=""
                style={{
                  width: '36px',
                  height: '36px',
                  objectFit: 'cover',
                  borderRadius: '6px',
                  flexShrink: 0,
                  border: '1px solid var(--border-color)',
                }}
              />
            )}
          </div>
        </div>

        {contextMenuNoteId === note.id && (
          <div
            className="dropdown-popover"
            style={{ right: '12px', top: '34px', minWidth: '175px' }}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            {isTrash ? (
              <>
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    restoreNote(note.id);
                    setContextMenuNoteId(null);
                  }}
                >
                  <RotateCcw size={13} />
                  <span>Restore Note</span>
                </button>
                <div className="dropdown-sep" />
                <button
                  type="button"
                  className="dropdown-item danger"
                  onClick={() => {
                    setContextMenuNoteId(null);
                    onConfirmPermanentDelete(note.id);
                  }}
                >
                  <Trash2 size={13} />
                  <span>Delete Forever</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    togglePin(note.id);
                    setContextMenuNoteId(null);
                  }}
                >
                  <Pin size={13} />
                  <span>{note.isPinned ? 'Unpin Note' : 'Pin Note'}</span>
                </button>
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    onOpenLockModal(note.id);
                    setContextMenuNoteId(null);
                  }}
                >
                  <Lock size={13} />
                  <span>{note.isLocked ? 'Lock Options' : 'Lock Note'}</span>
                </button>

                {folders.length > 1 && (
                  <>
                    <div className="dropdown-sep" />
                    <div style={{ padding: '4px 8px', fontSize: '10.5px', fontWeight: 600, color: 'var(--text-muted)' }}>
                      MOVE TO
                    </div>
                    <div style={{ maxHeight: '170px', overflowY: 'auto' }}>
                      {note.folderId !== 'quick-notes' && (
                        <button
                          type="button"
                          className="dropdown-item"
                          onClick={() => {
                            moveNoteToFolder(note.id, 'quick-notes');
                            setContextMenuNoteId(null);
                          }}
                        >
                          <FolderInput size={12} color="#8b5cf6" />
                          <span>Quick Notes</span>
                        </button>
                      )}
                      {folders
                        .filter((f) => f.id !== note.folderId)
                        .map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            className="dropdown-item"
                            onClick={() => {
                              moveNoteToFolder(note.id, f.id);
                              setContextMenuNoteId(null);
                            }}
                          >
                            <FolderInput size={12} color="var(--accent)" />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {f.name}
                            </span>
                          </button>
                        ))}
                    </div>
                  </>
                )}

                <div className="dropdown-sep" />
                <button
                  type="button"
                  className="dropdown-item danger"
                  onClick={() => {
                    deleteNote(note.id);
                    setContextMenuNoteId(null);
                  }}
                >
                  <Trash2 size={13} />
                  <span>Move to Trash</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="notes-pane">
      {/* Minimal Clean Header: Search + Compose + View/Sort Menu */}
      <div className="notes-header titlebar-drag">
        {!isSidebarOpen && (
          <button
            type="button"
            className="icon-btn sm no-drag"
            onClick={toggleSidebar}
            title="Show Sidebar (Ctrl+\)"
            style={{ color: 'var(--accent)' }}
          >
            <PanelLeftOpen size={15} />
          </button>
        )}

        <div className="search-box no-drag">
          <Search size={13} color="var(--text-muted)" />
          <input
            type="text"
            className="search-input"
            placeholder="Search notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')} style={{ display: 'flex' }}>
              <X size={12} color="var(--text-secondary)" />
            </button>
          )}
        </div>

        <button
          type="button"
          className="icon-btn sm no-drag"
          onClick={() => createNote()}
          title="New Note (Ctrl+N)"
          style={{ color: 'var(--accent)' }}
        >
          <SquarePen size={15} />
        </button>

        <div ref={headerMenuRef} style={{ position: 'relative' }} className="no-drag">
          <button
            type="button"
            className={`icon-btn sm ${isHeaderMenuOpen ? 'active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setIsHeaderMenuOpen(!isHeaderMenuOpen);
            }}
            title="View & Sort Options"
          >
            <MoreHorizontal size={15} />
          </button>

          {isHeaderMenuOpen && (
            <div className="dropdown-popover" style={{ right: 0, top: '34px', minWidth: '178px' }}>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  setViewMode('list');
                  setIsHeaderMenuOpen(false);
                }}
              >
                <ListIcon size={13} />
                <span style={{ flex: 1 }}>View as List</span>
                {settings.viewMode === 'list' && <Check size={13} color="var(--accent)" />}
              </button>
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  setViewMode('gallery');
                  setIsHeaderMenuOpen(false);
                }}
              >
                <LayoutGrid size={13} />
                <span style={{ flex: 1 }}>View as Gallery</span>
                {settings.viewMode === 'gallery' && <Check size={13} color="var(--accent)" />}
              </button>

              <div className="dropdown-sep" />
              <div style={{ padding: '3px 8px', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)' }}>
                SORT BY
              </div>
              <button type="button" className="dropdown-item" onClick={() => handleSortOption('updatedAt')}>
                <span style={{ flex: 1 }}>Date Edited</span>
                {settings.sortBy === 'updatedAt' && <Check size={13} color="var(--accent)" />}
              </button>
              <button type="button" className="dropdown-item" onClick={() => handleSortOption('createdAt')}>
                <span style={{ flex: 1 }}>Date Created</span>
                {settings.sortBy === 'createdAt' && <Check size={13} color="var(--accent)" />}
              </button>
              <button type="button" className="dropdown-item" onClick={() => handleSortOption('title')}>
                <span style={{ flex: 1 }}>Title (A–Z)</span>
                {settings.sortBy === 'title' && <Check size={13} color="var(--accent)" />}
              </button>

              <div className="dropdown-sep" />
              <button
                type="button"
                className="dropdown-item"
                onClick={() => {
                  toggleNotesList();
                  setIsHeaderMenuOpen(false);
                }}
              >
                <Columns2 size={13} />
                <span>Hide Notes List</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Clean Title Subheader */}
      <div className="notes-subheader">
        <span className="notes-subheader-title">{currentHeadingLabel}</span>
        <span className="notes-subheader-count">
          {filteredNotes.length === 1 ? '1 note' : `${filteredNotes.length} notes`}
        </span>
      </div>

      {sidebarSelection.type === 'tag' && (
        <div className="tag-filter-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--accent)', fontWeight: 600 }}>
            <Hash size={13} />
            <span>#{sidebarSelection.tag}</span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarSelection({ type: 'all' })}
            className="tag-clear-btn"
          >
            <span>Clear</span>
            <X size={12} />
          </button>
        </div>
      )}

      {isTrash && (
        <div className="trash-list-banner">
          <span style={{ color: 'var(--text-secondary)', fontSize: '11.5px' }}>
            Deleted notes stay safe until cleared
          </span>
          {filteredNotes.length > 0 && (
            <button
              type="button"
              style={{ color: '#ef4444', fontWeight: 600, fontSize: '11.5px' }}
              onClick={onConfirmEmptyTrash}
            >
              Empty Trash
            </button>
          )}
        </div>
      )}

      {/* Notes Feed */}
      <div className="notes-list no-drag">
        {filteredNotes.length === 0 ? (
          <div className="empty-notes-list">
            <span>{searchQuery ? 'No matching notes' : 'No notes yet'}</span>
            {!searchQuery && !isTrash && (
              <button
                type="button"
                className="apple-btn"
                style={{ fontSize: '12px', padding: '6px 14px' }}
                onClick={() => createNote()}
              >
                + New Note
              </button>
            )}
          </div>
        ) : settings.viewMode === 'gallery' ? (
          <div className="notes-gallery-grid">
            {filteredNotes.map(renderGalleryCard)}
          </div>
        ) : (
          <>
            {pinnedNotes.length > 0 && (
              <div style={{ marginBottom: '6px' }}>
                <div className="section-label">Pinned</div>
                {pinnedNotes.map(renderNoteCard)}
              </div>
            )}

            {groupedUnpinned.prev7Days.length > 0 && (
              <div style={{ marginBottom: '6px' }}>
                <div className="section-label">Previous 7 Days</div>
                {groupedUnpinned.prev7Days.map(renderNoteCard)}
              </div>
            )}

            {groupedUnpinned.prev30Days.length > 0 && (
              <div style={{ marginBottom: '6px' }}>
                <div className="section-label">Previous 30 Days</div>
                {groupedUnpinned.prev30Days.map(renderNoteCard)}
              </div>
            )}

            {Object.entries(groupedUnpinned.older).map(([year, notesInYear]) => (
              <div key={year} style={{ marginBottom: '6px' }}>
                <div className="section-label">{year}</div>
                {notesInYear.map(renderNoteCard)}
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
};
