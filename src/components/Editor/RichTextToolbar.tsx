import React, { useRef, useState, useEffect } from 'react';
import { Editor } from '@tiptap/react';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Highlighter,
  CheckSquare,
  List,
  ListOrdered,
  Table as TableIcon,
  Image as ImageIcon,
  Link as LinkIcon,
  Minus,
  Code,
  ChevronDown,
  Check,
  Video,
  X,
} from 'lucide-react';
import { extractYouTubeVideoId, extractDomain } from './extensions/LinkCard';
import { fetchLinkMetadata, saveMediaAttachment } from '../../services/storage';

interface RichTextToolbarProps {
  editor: Editor | null;
}

const STYLE_OPTIONS = [
  { value: 'title', label: 'Title', fontStyle: { fontSize: '15px', fontWeight: 700 } },
  { value: 'heading', label: 'Heading', fontStyle: { fontSize: '14px', fontWeight: 600 } },
  { value: 'subheading', label: 'Subheading', fontStyle: { fontSize: '13px', fontWeight: 600 } },
  { value: 'body', label: 'Body', fontStyle: { fontSize: '13px', fontWeight: 400 } },
  { value: 'code', label: 'Monospaced', fontStyle: { fontSize: '12px', fontFamily: 'monospace' } },
];

export const RichTextToolbar: React.FC<RichTextToolbarProps> = ({ editor }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const [isStyleMenuOpen, setIsStyleMenuOpen] = useState(false);
  const [popoverMode, setPopoverMode] = useState<'none' | 'link' | 'card'>('none');
  const [urlInput, setUrlInput] = useState('');
  const [isLoadingCard, setIsLoadingCard] = useState(false);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsStyleMenuOpen(false);
      }
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setPopoverMode('none');
      }
    };
    if (isStyleMenuOpen || popoverMode !== 'none') {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isStyleMenuOpen, popoverMode]);

  if (!editor) return null;

  const getCurrentHeadingStyle = (): string => {
    if (editor.isActive('heading', { level: 1 })) return 'title';
    if (editor.isActive('heading', { level: 2 })) return 'heading';
    if (editor.isActive('heading', { level: 3 })) return 'subheading';
    if (editor.isActive('codeBlock')) return 'code';
    return 'body';
  };

  const handleSelectStyle = (val: string) => {
    setIsStyleMenuOpen(false);
    if (val === 'title') {
      editor.chain().focus().setHeading({ level: 1 }).run();
    } else if (val === 'heading') {
      editor.chain().focus().setHeading({ level: 2 }).run();
    } else if (val === 'subheading') {
      editor.chain().focus().setHeading({ level: 3 }).run();
    } else if (val === 'code') {
      editor.chain().focus().toggleCodeBlock().run();
    } else {
      editor.chain().focus().setParagraph().run();
    }
  };

  const currentStyleValue = getCurrentHeadingStyle();
  const currentStyleObj = STYLE_OPTIONS.find((s) => s.value === currentStyleValue) || STYLE_OPTIONS[3];

  const handleInsertImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async () => {
        if (typeof reader.result === 'string') {
          const mediaUrl = await saveMediaAttachment(reader.result);
          (editor.chain().focus() as any)
            .setImage({ src: mediaUrl, width: '100%', alignment: 'center' })
            .run();
        }
      };
      reader.readAsDataURL(file);
    }
    if (e.target) e.target.value = '';
  };

  const openLinkPopover = () => {
    const previousUrl = editor.getAttributes('link').href || '';
    setUrlInput(previousUrl);
    setPopoverMode(popoverMode === 'link' ? 'none' : 'link');
  };

  const openCardPopover = () => {
    setUrlInput('');
    setPopoverMode(popoverMode === 'card' ? 'none' : 'card');
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = urlInput.trim();

    if (popoverMode === 'link') {
      if (!raw) {
        editor.chain().focus().extendMarkRange('link').unsetLink().run();
      } else {
        const normalized = raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`;
        editor.chain().focus().extendMarkRange('link').setLink({ href: normalized }).run();
      }
      setPopoverMode('none');
      return;
    }

    if (popoverMode === 'card' && raw) {
      const normalized = raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`;
      setIsLoadingCard(true);
      try {
        const meta = await fetchLinkMetadata(normalized);
        (editor.chain().focus() as any)
          .insertContent([
            {
              type: 'linkCard',
              attrs: {
                url: meta.url,
                videoId: meta.videoId || extractYouTubeVideoId(normalized),
                title: meta.title,
                description: meta.description || normalized,
                image: meta.image || null,
                domain: meta.domain || extractDomain(normalized),
              },
            },
            { type: 'paragraph' },
          ])
          .run();
      } finally {
        setIsLoadingCard(false);
        setPopoverMode('none');
      }
    }
  };

  return (
    <div className="rich-toolbar" style={{ position: 'relative' }}>
      {/* Custom Apple-style Paragraph / Heading Style Dropdown */}
      <div ref={dropdownRef} style={{ position: 'relative' }}>
        <button
          type="button"
          onClick={() => setIsStyleMenuOpen(!isStyleMenuOpen)}
          className="toolbar-select-btn"
          title="Text Style"
        >
          <span>{currentStyleObj.label}</span>
          <ChevronDown size={12} color="var(--text-secondary)" />
        </button>

        {isStyleMenuOpen && (
          <div className="apple-style-menu">
            {STYLE_OPTIONS.map((opt) => {
              const active = opt.value === currentStyleValue;
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`apple-style-option ${active ? 'active' : ''}`}
                  onClick={() => handleSelectStyle(opt.value)}
                >
                  <span style={opt.fontStyle}>{opt.label}</span>
                  {active && <Check size={14} color="var(--accent)" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="toolbar-divider" />

      <button
        type="button"
        className={`icon-btn sm ${editor.isActive('bold') ? 'active' : ''}`}
        onClick={() => editor.chain().focus().toggleBold().run()}
        title="Bold (Ctrl+B)"
      >
        <Bold size={14} />
      </button>
      <button
        type="button"
        className={`icon-btn sm ${editor.isActive('italic') ? 'active' : ''}`}
        onClick={() => editor.chain().focus().toggleItalic().run()}
        title="Italic (Ctrl+I)"
      >
        <Italic size={14} />
      </button>
      <button
        type="button"
        className={`icon-btn sm ${editor.isActive('underline') ? 'active' : ''}`}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        title="Underline (Ctrl+U)"
      >
        <UnderlineIcon size={14} />
      </button>
      <button
        type="button"
        className={`icon-btn sm ${editor.isActive('strike') ? 'active' : ''}`}
        onClick={() => editor.chain().focus().toggleStrike().run()}
        title="Strikethrough"
      >
        <Strikethrough size={14} />
      </button>
      <button
        type="button"
        className={`icon-btn sm ${editor.isActive('highlight') ? 'active' : ''}`}
        onClick={() => editor.chain().focus().toggleHighlight().run()}
        title="Highlight"
      >
        <Highlighter size={14} />
      </button>

      <div className="toolbar-divider" />

      <button
        type="button"
        className={`icon-btn sm ${editor.isActive('taskList') ? 'active' : ''}`}
        onClick={() => editor.chain().focus().toggleTaskList().run()}
        title="Checklist (Ctrl+Shift+9)"
      >
        <CheckSquare size={14} />
      </button>
      <button
        type="button"
        className={`icon-btn sm ${editor.isActive('bulletList') ? 'active' : ''}`}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        title="Bullet List"
      >
        <List size={14} />
      </button>
      <button
        type="button"
        className={`icon-btn sm ${editor.isActive('orderedList') ? 'active' : ''}`}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        title="Numbered List"
      >
        <ListOrdered size={14} />
      </button>

      <div className="toolbar-divider" />

      <button
        type="button"
        className={`icon-btn sm ${editor.isActive('table') ? 'active' : ''}`}
        onClick={() =>
          editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
        }
        title="Insert Table"
      >
        <TableIcon size={14} />
      </button>

      <button
        type="button"
        className={`icon-btn sm ${editor.isActive('link') || popoverMode === 'link' ? 'active' : ''}`}
        onClick={openLinkPopover}
        title="Insert Inline Link"
      >
        <LinkIcon size={14} />
      </button>

      <button
        type="button"
        className={`icon-btn sm ${popoverMode === 'card' ? 'active' : ''}`}
        onClick={openCardPopover}
        title="Insert Rich Link / YouTube Preview Card"
      >
        <Video size={14} />
      </button>

      <button
        type="button"
        className="icon-btn sm"
        onClick={() => fileInputRef.current?.click()}
        title="Insert Image (Resizable)"
      >
        <ImageIcon size={14} />
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleInsertImage}
      />

      <button
        type="button"
        className={`icon-btn sm ${editor.isActive('code') ? 'active' : ''}`}
        onClick={() => editor.chain().focus().toggleCode().run()}
        title="Inline Code"
      >
        <Code size={14} />
      </button>

      <button
        type="button"
        className="icon-btn sm"
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
        title="Divider Line"
      >
        <Minus size={14} />
      </button>

      {/* Modern Inline URL / Card Popover (replaces broken window.prompt) */}
      {popoverMode !== 'none' && (
        <div ref={popoverRef} className="toolbar-url-popover no-drag">
          <form onSubmit={handleUrlSubmit} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <input
              type="text"
              autoFocus
              className="toolbar-url-input"
              placeholder={
                popoverMode === 'card'
                  ? 'Paste YouTube or website URL...'
                  : 'https://example.com'
              }
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setPopoverMode('none');
              }}
            />
            <button type="submit" className="apple-btn" style={{ padding: '4px 10px', fontSize: '11.5px' }} disabled={isLoadingCard}>
              {isLoadingCard ? 'Loading...' : popoverMode === 'card' ? 'Embed Card' : 'Apply'}
            </button>
            <button
              type="button"
              className="icon-btn sm"
              onClick={() => setPopoverMode('none')}
              title="Cancel"
            >
              <X size={13} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
