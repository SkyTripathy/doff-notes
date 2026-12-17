import React, { useEffect, useState } from 'react';
import { Editor } from '@tiptap/react';
import {
  Heading1,
  Heading2,
  Heading3,
  CheckSquare,
  List,
  ListOrdered,
  Quote,
  Code,
  Table as TableIcon,
  Image as ImageIcon,
  Video,
  Minus,
} from 'lucide-react';

export interface SlashItem {
  id: string;
  label: string;
  hint: string;
  keywords: string;
  icon: React.ReactNode;
  action: () => void;
}

interface SlashMenuProps {
  editor: Editor;
  query: string;
  position: { top: number; left: number };
  onClose: () => void;
  onTriggerImageUpload: () => void;
  onTriggerLinkCard: () => void;
}

export const SlashMenu: React.FC<SlashMenuProps> = ({
  editor,
  query,
  position,
  onClose,
  onTriggerImageUpload,
  onTriggerLinkCard,
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const deleteSlashTrigger = () => {
    const { from } = editor.state.selection;
    const textBefore = editor.state.doc.textBetween(Math.max(0, from - 32), from, '\n');
    const match = textBefore.match(/\/([a-zA-Z0-9]*)$/);
    if (match) {
      const start = from - match[0].length;
      editor.chain().focus().deleteRange({ from: start, to: from }).run();
    }
  };

  const allItems: SlashItem[] = [
    {
      id: 'h1',
      label: 'Title Heading',
      hint: 'Large section title',
      keywords: 'title h1 heading big',
      icon: <Heading1 size={15} />,
      action: () => {
        deleteSlashTrigger();
        editor.chain().focus().setHeading({ level: 1 }).run();
      },
    },
    {
      id: 'h2',
      label: 'Heading',
      hint: 'Medium section heading',
      keywords: 'h2 heading section',
      icon: <Heading2 size={15} />,
      action: () => {
        deleteSlashTrigger();
        editor.chain().focus().setHeading({ level: 2 }).run();
      },
    },
    {
      id: 'h3',
      label: 'Subheading',
      hint: 'Small section heading',
      keywords: 'h3 subheading small',
      icon: <Heading3 size={15} />,
      action: () => {
        deleteSlashTrigger();
        editor.chain().focus().setHeading({ level: 3 }).run();
      },
    },
    {
      id: 'todo',
      label: 'Checklist',
      hint: 'Interactive to-do list',
      keywords: 'todo task checklist check',
      icon: <CheckSquare size={15} />,
      action: () => {
        deleteSlashTrigger();
        editor.chain().focus().toggleTaskList().run();
      },
    },
    {
      id: 'bullet',
      label: 'Bullet List',
      hint: 'Simple bulleted items',
      keywords: 'bullet list ul points',
      icon: <List size={15} />,
      action: () => {
        deleteSlashTrigger();
        editor.chain().focus().toggleBulletList().run();
      },
    },
    {
      id: 'ordered',
      label: 'Numbered List',
      hint: 'Ordered steps 1, 2, 3',
      keywords: 'number ordered list ol',
      icon: <ListOrdered size={15} />,
      action: () => {
        deleteSlashTrigger();
        editor.chain().focus().toggleOrderedList().run();
      },
    },
    {
      id: 'quote',
      label: 'Quote',
      hint: 'Capture a quote or callout',
      keywords: 'quote blockquote callout',
      icon: <Quote size={15} />,
      action: () => {
        deleteSlashTrigger();
        editor.chain().focus().toggleBlockquote().run();
      },
    },
    {
      id: 'code',
      label: 'Code Block',
      hint: 'Monospaced snippet',
      keywords: 'code monospace snippet',
      icon: <Code size={15} />,
      action: () => {
        deleteSlashTrigger();
        editor.chain().focus().toggleCodeBlock().run();
      },
    },
    {
      id: 'table',
      label: 'Table',
      hint: '3x3 structured grid',
      keywords: 'table grid spreadsheet',
      icon: <TableIcon size={15} />,
      action: () => {
        deleteSlashTrigger();
        editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
      },
    },
    {
      id: 'image',
      label: 'Image',
      hint: 'Insert resizable photo',
      keywords: 'image photo picture screenshot',
      icon: <ImageIcon size={15} />,
      action: () => {
        deleteSlashTrigger();
        onTriggerImageUpload();
      },
    },
    {
      id: 'card',
      label: 'Link / YouTube Card',
      hint: 'Rich preview with thumbnail',
      keywords: 'youtube video link card embed url',
      icon: <Video size={15} />,
      action: () => {
        deleteSlashTrigger();
        onTriggerLinkCard();
      },
    },
    {
      id: 'divider',
      label: 'Divider',
      hint: 'Clean horizontal rule',
      keywords: 'divider line hr separator',
      icon: <Minus size={15} />,
      action: () => {
        deleteSlashTrigger();
        editor.chain().focus().setHorizontalRule().run();
      },
    },
  ];

  const q = query.toLowerCase().trim();
  const filtered = q
    ? allItems.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.keywords.toLowerCase().includes(q)
      )
    : allItems;

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        e.stopPropagation();
        filtered[selectedIndex].action();
        onClose();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [filtered, selectedIndex, onClose]);

  if (filtered.length === 0) return null;

  return (
    <div
      className="slash-menu-popover no-drag"
      style={{
        top: `${position.top}px`,
        left: `${position.left}px`,
      }}
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="slash-menu-header">Insert Block</div>
      <div className="slash-menu-list">
        {filtered.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            className={`slash-menu-item ${idx === selectedIndex ? 'active' : ''}`}
            onMouseEnter={() => setSelectedIndex(idx)}
            onClick={() => {
              item.action();
              onClose();
            }}
          >
            <div className="slash-menu-icon">{item.icon}</div>
            <div style={{ textAlign: 'left', minWidth: 0 }}>
              <div className="slash-menu-label">{item.label}</div>
              <div className="slash-menu-hint">{item.hint}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
