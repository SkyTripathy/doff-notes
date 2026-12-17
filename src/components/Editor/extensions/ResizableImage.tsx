import React, { useState, useRef, useEffect } from 'react';
import Image from '@tiptap/extension-image';
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewProps } from '@tiptap/react';
import { Trash2, AlignLeft, AlignCenter, AlignRight, CornerDownLeft } from 'lucide-react';

const ResizableImageComponent: React.FC<NodeViewProps> = ({
  node,
  updateAttributes,
  deleteNode,
  selected,
  editor,
  getPos,
}) => {
  const { src, alt, width = '100%', alignment = 'center' } = node.attrs;
  const [isResizing, setIsResizing] = useState(false);
  const [activeWidth, setActiveWidth] = useState<string>(width);
  const containerRef = useRef<HTMLDivElement>(null);
  const startXRef = useRef(0);
  const startWidthRef = useRef(0);

  useEffect(() => {
    setActiveWidth(width);
  }, [width]);

  const setPresetWidth = (newWidth: string) => {
    setActiveWidth(newWidth);
    updateAttributes({ width: newWidth });
  };

  const setAlign = (newAlign: 'left' | 'center' | 'right') => {
    updateAttributes({ alignment: newAlign });
  };

  const handleContinueBelow = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (editor && typeof getPos === 'function') {
      const pos = getPos();
      const afterPos = pos + node.nodeSize;
      const nextNode = editor.state.doc.nodeAt(afterPos);
      if (nextNode && nextNode.type.name === 'paragraph') {
        editor.commands.focus(afterPos + 1);
      } else {
        editor
          .chain()
          .insertContentAt(afterPos, { type: 'paragraph' })
          .focus(afterPos + 1)
          .run();
      }
    }
  };

  const handleMouseDown = (e: React.MouseEvent, direction: 'right' | 'corner' = 'corner') => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
    startXRef.current = e.clientX;
    const currentElem = containerRef.current;
    if (currentElem) {
      startWidthRef.current = currentElem.getBoundingClientRect().width;
    }

    const computeWidth = (clientX: number) => {
      const parentElem = containerRef.current?.parentElement;
      const parentWidth = parentElem?.getBoundingClientRect().width || 800;
      const multiplier = alignment === 'center' && direction === 'corner' ? 1.4 : 1;
      const deltaX = (clientX - startXRef.current) * multiplier;
      const newPixelWidth = Math.max(120, Math.min(parentWidth, startWidthRef.current + deltaX));
      const newPercent = Math.min(100, Math.max(15, Math.round((newPixelWidth / parentWidth) * 100)));
      return `${newPercent}%`;
    };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      moveEvent.preventDefault();
      setActiveWidth(computeWidth(moveEvent.clientX));
    };

    const handleMouseUp = (upEvent: MouseEvent) => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      setIsResizing(false);
      const finalWidth = computeWidth(upEvent.clientX);
      setActiveWidth(finalWidth);
      updateAttributes({ width: finalWidth });
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const getAlignmentFlex = () => {
    if (alignment === 'left') return 'flex-start';
    if (alignment === 'right') return 'flex-end';
    return 'center';
  };

  const isControlsVisible = selected || isResizing;

  return (
    <NodeViewWrapper
      className="resizable-image-wrapper"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: getAlignmentFlex(),
        margin: '18px 0',
        position: 'relative',
        width: '100%',
      }}
    >
      <div
        ref={containerRef}
        className={`modern-image-frame ${isControlsVisible ? 'is-selected' : ''}`}
        style={{
          position: 'relative',
          width: activeWidth,
          maxWidth: '100%',
          transition: isResizing ? 'none' : 'width 0.14s ease',
          borderRadius: '10px',
          outline: isControlsVisible ? '2px solid var(--accent)' : '1px solid transparent',
          boxShadow: isControlsVisible ? '0 8px 24px rgba(0, 0, 0, 0.22)' : '0 2px 10px rgba(0, 0, 0, 0.08)',
        }}
      >
        {/* Minimalist Floating Action Bar (sits cleanly above image only when clicked) */}
        {isControlsVisible && (
          <div className="image-floating-toolbar no-drag" onMouseDown={(e) => e.stopPropagation()}>
            {(['25%', '50%', '75%', '100%'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                className={`img-ctrl-btn ${activeWidth === preset ? 'active' : ''}`}
                onClick={() => setPresetWidth(preset)}
                title={`Width ${preset}`}
              >
                {preset}
              </button>
            ))}

            <span className="img-ctrl-sep" />

            <button
              type="button"
              className={`img-ctrl-icon ${alignment === 'left' ? 'active' : ''}`}
              onClick={() => setAlign('left')}
              title="Align Left"
            >
              <AlignLeft size={13} />
            </button>
            <button
              type="button"
              className={`img-ctrl-icon ${alignment === 'center' ? 'active' : ''}`}
              onClick={() => setAlign('center')}
              title="Align Center"
            >
              <AlignCenter size={13} />
            </button>
            <button
              type="button"
              className={`img-ctrl-icon ${alignment === 'right' ? 'active' : ''}`}
              onClick={() => setAlign('right')}
              title="Align Right"
            >
              <AlignRight size={13} />
            </button>

            <span className="img-ctrl-sep" />

            <button
              type="button"
              className="img-ctrl-icon"
              onClick={handleContinueBelow}
              title="Write below image (Enter)"
            >
              <CornerDownLeft size={13} />
            </button>

            <button
              type="button"
              className="img-ctrl-icon danger"
              onClick={() => deleteNode()}
              title="Delete Image"
            >
              <Trash2 size={13} />
            </button>
          </div>
        )}

        <img
          src={src}
          alt={alt || ''}
          style={{
            display: 'block',
            width: '100%',
            height: 'auto',
            borderRadius: '10px',
            userSelect: 'none',
          }}
        />

        {/* Sleek Notion-style right-edge pill resize bar */}
        <div
          className="image-edge-handle"
          onMouseDown={(e) => handleMouseDown(e, 'right')}
          title="Drag horizontally to resize"
        />

        {/* Corner resize grip when selected */}
        {isControlsVisible && (
          <div
            className="image-corner-handle"
            onMouseDown={(e) => handleMouseDown(e, 'corner')}
            title="Drag corner to resize"
          />
        )}

        {isResizing && (
          <div className="image-size-badge">{activeWidth}</div>
        )}
      </div>
    </NodeViewWrapper>
  );
};

export const ResizableImage = Image.extend({
  name: 'image',

  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: '100%',
        parseHTML: (element) => element.getAttribute('data-width') || element.style.width || '100%',
        renderHTML: (attributes) => ({
          'data-width': attributes.width,
          style: `width: ${attributes.width}; max-width: 100%; height: auto; display: block; border-radius: 10px;`,
        }),
      },
      alignment: {
        default: 'center',
        parseHTML: (element) => element.getAttribute('data-alignment') || 'center',
        renderHTML: (attributes) => ({
          'data-alignment': attributes.alignment,
        }),
      },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageComponent);
  },

  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const { state } = editor;
        const { selection } = state;
        if ('node' in selection && (selection as any).node?.type.name === 'image') {
          const afterPos = selection.$to.after();
          const nextNode = state.doc.nodeAt(afterPos);
          if (nextNode && nextNode.type.name === 'paragraph') {
            return editor.commands.focus(afterPos + 1);
          }
          return editor
            .chain()
            .insertContentAt(afterPos, { type: 'paragraph' })
            .focus(afterPos + 1)
            .run();
        }
        return false;
      },
      ArrowDown: ({ editor }) => {
        const { state } = editor;
        const { selection } = state;
        if ('node' in selection && (selection as any).node?.type.name === 'image') {
          const afterPos = selection.$to.after();
          if (afterPos <= state.doc.content.size) {
            return editor.commands.focus(afterPos + 1);
          }
        }
        return false;
      },
    };
  },
});
