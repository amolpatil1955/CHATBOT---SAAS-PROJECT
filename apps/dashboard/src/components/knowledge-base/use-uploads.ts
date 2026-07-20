'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface UploadedFile {
  id: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  version: number;
  pageCount: number | null;
  imageOnly: boolean;
  documentId: string | null;
  documentStatus: string | null;
  chunkCount: number;
  vectorCount: number;
  createdAt: string;
}

const TERMINAL = new Set(['INDEXED', 'FAILED']);

export function useUploads() {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/knowledge-base/uploads');
      const data = (await response.json()) as { files?: UploadedFile[] };
      setFiles(data.files ?? []);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [load]);

  // Poll while any document is still processing.
  useEffect(() => {
    const active = files.some(
      (file) => file.documentStatus !== null && !TERMINAL.has(file.documentStatus),
    );
    if (active && !pollRef.current) {
      pollRef.current = setInterval(() => void load(), 1500);
    } else if (!active && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, [files, load]);

  const upload = useCallback(
    async (fileList: FileList | File[]) => {
      setError(null);
      setNotice(null);
      setUploading(true);
      try {
        for (const file of Array.from(fileList)) {
          const form = new FormData();
          form.append('file', file);
          const response = await fetch('/api/knowledge-base/upload', {
            method: 'POST',
            body: form,
          });
          const data = (await response.json()) as {
            error?: string;
            duplicate?: boolean;
            imageOnly?: boolean;
          };
          if (!response.ok) {
            setError(data.error ?? `Failed to upload ${file.name}.`);
          } else if (data.duplicate) {
            setNotice(`${file.name} is already in your knowledge base.`);
          } else if (data.imageOnly) {
            setNotice(`${file.name} has no text layer (scanned). Stored, pending OCR.`);
          }
        }
        await load();
      } finally {
        setUploading(false);
      }
    },
    [load],
  );

  const remove = useCallback(
    async (id: string) => {
      await fetch(`/api/knowledge-base/uploads/${id}`, { method: 'DELETE' });
      await load();
    },
    [load],
  );

  const reindex = useCallback(
    async (id: string) => {
      await fetch(`/api/knowledge-base/uploads/${id}`, { method: 'POST' });
      await load();
    },
    [load],
  );

  return { files, uploading, error, notice, upload, remove, reindex };
}
