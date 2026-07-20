import * as React from 'react';

import { cn } from '../../lib/utils';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'border-input bg-background ring-offset-background placeholder:text-muted-foreground field-sizing-content flex min-h-20 w-full rounded-md border px-3 py-2 text-sm shadow-sm outline-none transition-colors',
        'focus-visible:border-ring focus-visible:ring-ring/40 focus-visible:ring-2',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
