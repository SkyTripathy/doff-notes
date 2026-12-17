import React, { useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewProps } from '@tiptap/react';
import { Play, ExternalLink, Copy, Check, Trash2, Globe, Video } from 'lucide-react';
import { openExternalUrl } from '../../../services/storage';

export function extractYouTubeVideoId(rawUrl: string): string | null {
  if (!rawUrl) return null;
  const match = rawUrl.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/
  );
  return match ? match[1] : null;
}

export function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return 'link';
  }
}

const LinkCardComponent: React.FC<NodeViewProps> = ({
  node,
  deleteNode,
  selected,
}) => {
  const { url, videoId, title, description, image, domain } = node.attrs;
  const [isPlaying, setIsPlaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imageError, setImageError] = useState(false);

  const cleanDomain = domain || extractDomain(url);
  const cleanTitle = title || cleanDomain || url;
  const cleanDesc = description || url;
  const isYouTube = !!videoId || cleanDomain.includes('youtube.com') || cleanDomain.includes('youtu.be');
  const effectiveVideoId = videoId || extractYouTubeVideoId(url);
  const previewThumb = isYouTube && effectiveVideoId
    ? `https://img.youtube.com/vi/${effectiveVideoId}/hqdefault.jpg`
    : image;

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleOpenExternal = (e: React.MouseEvent) => {
    e.stopPropagation();
    openExternalUrl(url);
  };

  return (
    <NodeViewWrapper
      className="link-card-node-wrapper"
      style={{
        margin: '16px 0',
        userSelect: 'none',
        display: 'block',
      }}
    >
      <div
        className={`apple-link-card-container ${selected ? 'is-selected' : ''}`}
        style={{
          border: selected ? '2px solid var(--accent)' : '1px solid var(--border-color)',
          borderRadius: '12px',
          overflow: 'hidden',
          backgroundColor: 'var(--bg-notes-list)',
          boxShadow: 'var(--shadow-sm)',
          maxWidth: '640px',
        }}
      >
        {isYouTube && effectiveVideoId ? (
          <div>
            {isPlaying ? (
              <div style={{ position: 'relative', width: '100%', paddingTop: '56.25%', backgroundColor: '#000' }}>
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${effectiveVideoId}?autoplay=1`}
                  title={cleanTitle}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    border: 'none',
                  }}
                />
              </div>
            ) : (
              <div
                onClick={() => setIsPlaying(true)}
                style={{
                  position: 'relative',
                  width: '100%',
                  height: '230px',
                  backgroundColor: '#111',
                  cursor: 'pointer',
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {!imageError && previewThumb ? (
                  <img
                    src={previewThumb}
                    alt={cleanTitle}
                    onError={() => setImageError(true)}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                    }}
                  />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', color: '#a1a1aa' }}>
                    <Video size={36} />
                    <span style={{ fontSize: '13px' }}>YouTube Video</span>
                  </div>
                )}

                <div
                  style={{
                    position: 'absolute',
                    width: '54px',
                    height: '54px',
                    borderRadius: '50%',
                    backgroundColor: 'rgba(239, 68, 68, 0.94)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)',
                  }}
                >
                  <Play size={22} fill="#ffffff" color="#ffffff" style={{ marginLeft: '3px' }} />
                </div>

                <div
                  style={{
                    position: 'absolute',
                    top: '10px',
                    left: '10px',
                    backgroundColor: 'rgba(0, 0, 0, 0.72)',
                    backdropFilter: 'blur(6px)',
                    color: '#ffffff',
                    padding: '3px 9px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: '#ef4444' }} />
                  <span>YouTube</span>
                </div>
              </div>
            )}

            <div
              style={{
                padding: '10px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderTop: '1px solid var(--border-color)',
                gap: '12px',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '13.5px',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={cleanTitle}
                >
                  {cleanTitle}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {cleanDesc}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }} className="no-drag">
                <button
                  type="button"
                  onClick={handleOpenExternal}
                  className="icon-btn"
                  title="Open in Browser"
                  style={{ width: '28px', height: '28px' }}
                >
                  <ExternalLink size={14} />
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="icon-btn"
                  title="Copy URL"
                  style={{ width: '28px', height: '28px' }}
                >
                  {copied ? <Check size={14} color="#22c55e" /> : <Copy size={14} />}
                </button>
                <button
                  type="button"
                  onClick={() => deleteNode()}
                  className="icon-btn"
                  title="Delete Card"
                  style={{ width: '28px', height: '28px', color: '#ef4444' }}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Rich Web Link Card (with optional preview thumbnail) */
          <div
            onClick={handleOpenExternal}
            style={{
              display: 'flex',
              alignItems: 'stretch',
              justifyContent: 'space-between',
              cursor: 'pointer',
              minHeight: '78px',
            }}
          >
            <div
              style={{
                flex: 1,
                minWidth: 0,
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: '4px',
              }}
            >
              <div
                style={{
                  fontSize: '13.5px',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {cleanTitle}
              </div>
              <div
                style={{
                  fontSize: '11.5px',
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {cleanDesc}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                <Globe size={11} color="var(--accent)" />
                <span style={{ fontSize: '11px', color: 'var(--accent)', fontWeight: 500 }}>
                  {cleanDomain}
                </span>
              </div>
            </div>

            {previewThumb && !imageError && (
              <div style={{ width: '130px', flexShrink: 0, overflow: 'hidden', borderLeft: '1px solid var(--border-color)' }}>
                <img
                  src={previewThumb}
                  alt={cleanTitle}
                  onError={() => setImageError(true)}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
            )}

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: '4px',
                padding: '6px',
                borderLeft: '1px solid var(--border-color)',
              }}
              className="no-drag"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={handleCopy}
                className="icon-btn"
                title="Copy URL"
                style={{ width: '26px', height: '26px' }}
              >
                {copied ? <Check size={13} color="#22c55e" /> : <Copy size={13} />}
              </button>
              <button
                type="button"
                onClick={() => deleteNode()}
                className="icon-btn"
                title="Remove Card"
                style={{ width: '26px', height: '26px', color: '#ef4444' }}
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
};

export const LinkCard = Node.create({
  name: 'linkCard',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      url: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-url') || '',
        renderHTML: (attributes) => ({ 'data-url': attributes.url }),
      },
      videoId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-video-id') || null,
        renderHTML: (attributes) => ({ 'data-video-id': attributes.videoId }),
      },
      title: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-title') || '',
        renderHTML: (attributes) => ({ 'data-title': attributes.title }),
      },
      description: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-description') || '',
        renderHTML: (attributes) => ({ 'data-description': attributes.description }),
      },
      image: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-image') || null,
        renderHTML: (attributes) => ({ 'data-image': attributes.image }),
      },
      domain: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-domain') || '',
        renderHTML: (attributes) => ({ 'data-domain': attributes.domain }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-link-card]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-link-card': '' }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(LinkCardComponent);
  },
});
