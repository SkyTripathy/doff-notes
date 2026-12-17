import { contextBridge, ipcRenderer } from 'electron';

export interface ElectronAPI {
  isElectron: boolean;
  loadDatabase: () => Promise<unknown>;
  saveDatabase: (data: unknown) => Promise<boolean>;
  createManualSnapshot: (data: unknown) => Promise<boolean>;
  listBackups: () => Promise<Array<{ filename: string; createdAt: number; noteCount: number; sizeBytes: number }>>;
  restoreBackup: (filename: string) => Promise<unknown>;
  saveMedia: (dataUrl: string) => Promise<string>;
  openExternal: (url: string) => Promise<boolean>;
  fetchLinkMetadata: (url: string) => Promise<unknown>;
  pickCloudFolder: () => Promise<string | null>;
  cloudFolderRead: (folderPath: string) => Promise<unknown>;
  cloudFolderWrite: (folderPath: string, data: unknown) => Promise<boolean>;
  exportPdf: (htmlContent: string, title: string) => Promise<boolean>;
  saveFile: (content: string, defaultFilename: string, extensions: string[]) => Promise<boolean>;
  exportAllToFolder: (data: unknown) => Promise<boolean>;
  minimizeWindow: () => void;
  maximizeWindow: () => void;
  closeWindow: () => void;
}

const api: ElectronAPI = {
  isElectron: true,
  loadDatabase: () => ipcRenderer.invoke('notes:load-database'),
  saveDatabase: (data: unknown) => ipcRenderer.invoke('notes:save-database', data),
  createManualSnapshot: (data: unknown) => ipcRenderer.invoke('notes:create-manual-snapshot', data),
  listBackups: () => ipcRenderer.invoke('notes:list-backups'),
  restoreBackup: (filename: string) => ipcRenderer.invoke('notes:restore-backup', filename),
  saveMedia: (dataUrl: string) => ipcRenderer.invoke('notes:save-media', dataUrl),
  openExternal: (url: string) => ipcRenderer.invoke('notes:open-external', url),
  fetchLinkMetadata: (url: string) => ipcRenderer.invoke('notes:fetch-link-metadata', url),
  pickCloudFolder: () => ipcRenderer.invoke('notes:pick-cloud-folder'),
  cloudFolderRead: (folderPath: string) => ipcRenderer.invoke('notes:cloud-folder-read', folderPath),
  cloudFolderWrite: (folderPath: string, data: unknown) =>
    ipcRenderer.invoke('notes:cloud-folder-write', folderPath, data),
  exportPdf: (htmlContent: string, title: string) =>
    ipcRenderer.invoke('notes:export-pdf', htmlContent, title),
  saveFile: (content: string, defaultFilename: string, extensions: string[]) =>
    ipcRenderer.invoke('notes:save-file', content, defaultFilename, extensions),
  exportAllToFolder: (data: unknown) =>
    ipcRenderer.invoke('notes:export-all-to-folder', data),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close'),
};

contextBridge.exposeInMainWorld('electronAPI', api);
