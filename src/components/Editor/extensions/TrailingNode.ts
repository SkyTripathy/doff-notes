import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';

/**
 * Ensures there is always an editable paragraph at the end of the document
 * without polluting the undo history stack (addToHistory: false).
 */
export const TrailingNode = Extension.create({
  name: 'trailingNode',

  addProseMirrorPlugins() {
    const pluginKey = new PluginKey('trailingNode');

    return [
      new Plugin({
        key: pluginKey,
        appendTransaction: (transactions, _oldState, newState) => {
          const docChanged = transactions.some((tr) => tr.docChanged);
          if (!docChanged && transactions.length > 0) return null;

          const { doc, schema, tr } = newState;
          const lastChild = doc.lastChild;

          if (!lastChild || lastChild.type.name !== 'paragraph') {
            const endPos = doc.content.size;
            tr.insert(endPos, schema.nodes.paragraph.create());
            tr.setMeta('addToHistory', false);
            return tr;
          }

          return null;
        },
      }),
    ];
  },
});
