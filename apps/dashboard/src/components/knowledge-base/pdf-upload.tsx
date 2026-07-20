'use client';

import { Badge, Button, Card, CardContent, cn } from '@chatbot-pro/ui';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  RefreshCw,
  ScanLine,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useRef, useState } from 'react';

import { useUploads, type UploadedFile } from './use-uploads';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const PROCESSING = new Set(['PENDING', 'PROCESSING', 'CHUNKING', 'EMBEDDING']);

export function PdfUpload() {
  const { files, uploading, error, notice, upload, remove, reindex } = useUploads();
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col gap-5">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click();
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          if (event.dataTransfer.files.length > 0) void upload(event.dataTransfer.files);
        }}
        className={cn(
          'flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition-colors',
          dragOver
            ? 'border-primary bg-primary/5'
            : 'border-border hover:border-primary/50 hover:bg-accent/40',
        )}
      >
        <span className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-2xl">
          {uploading ? (
            <Loader2 className="size-6 animate-spin" />
          ) : (
            <UploadCloud className="size-6" />
          )}
        </span>
        <div>
          <p className="font-medium">
            {uploading ? 'Uploading…' : 'Drop PDFs here or click to browse'}
          </p>
          <p className="text-muted-foreground text-sm">
            Up to 25 MB each. Text is extracted and indexed automatically.
          </p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="hidden"
          onChange={(event) => {
            if (event.target.files && event.target.files.length > 0)
              void upload(event.target.files);
            event.target.value = '';
          }}
        />
      </div>

      {error && (
        <div className="border-destructive/30 bg-destructive/5 text-destructive rounded-md border px-3 py-2.5 text-sm">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2.5 text-sm text-amber-700 dark:text-amber-400">
          {notice}
        </div>
      )}

      <Card className="gap-0 py-0">
        <CardContent className="p-0">
          {files.length === 0 ? (
            <p className="text-muted-foreground p-6 text-center text-sm">No files uploaded yet.</p>
          ) : (
            <ul className="divide-y">
              {files.map((file) => (
                <FileRow
                  key={file.id}
                  file={file}
                  onDelete={() => void remove(file.id)}
                  onReindex={() => void reindex(file.id)}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function FileRow({
  file,
  onDelete,
  onReindex,
}: {
  file: UploadedFile;
  onDelete: () => void;
  onReindex: () => void;
}) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span className="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-lg">
        <FileText className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">{file.filename}</span>
          {file.version > 1 && (
            <Badge variant="outline" className="text-[10px]">
              v{file.version}
            </Badge>
          )}
        </div>
        <span className="text-muted-foreground text-xs">
          {formatBytes(file.sizeBytes)}
          {file.pageCount ? ` · ${file.pageCount} pages` : ''}
          {file.chunkCount > 0 ? ` · ${file.chunkCount} chunks · ${file.vectorCount} vectors` : ''}
        </span>
      </div>
      <StatusBadge file={file} />
      <div className="flex shrink-0 items-center gap-1">
        {file.documentId && (
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            onClick={onReindex}
            aria-label="Re-index"
          >
            <RefreshCw className="size-4" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-destructive size-8"
          onClick={onDelete}
          aria-label="Delete"
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </li>
  );
}

function StatusBadge({ file }: { file: UploadedFile }) {
  if (file.imageOnly && !file.documentId) {
    return (
      <Badge variant="outline" className="gap-1 text-amber-600 dark:text-amber-400">
        <ScanLine className="size-3" /> OCR pending
      </Badge>
    );
  }
  const status = file.documentStatus;
  if (status === 'INDEXED') {
    return (
      <Badge variant="success" className="gap-1">
        <CheckCircle2 className="size-3" /> Ready
      </Badge>
    );
  }
  if (status === 'FAILED') {
    return (
      <Badge variant="destructive" className="gap-1">
        <AlertCircle className="size-3" /> Failed
      </Badge>
    );
  }
  if (status && PROCESSING.has(status)) {
    return (
      <Badge variant="secondary" className="gap-1">
        <Loader2 className="size-3 animate-spin" />{' '}
        {status === 'EMBEDDING' ? 'Embedding' : status === 'CHUNKING' ? 'Chunking' : 'Indexing'}
      </Badge>
    );
  }
  return <Badge variant="secondary">Stored</Badge>;
}
