import { useState } from 'react';

import { deleteStoredImage } from '@/lib/imageStore';

/**
 * Photos chosen while a form is open are copied into the app straight away. This keeps
 * track of them so the ones that were not kept are deleted when the form is saved or left.
 */
export function usePickedPhotos() {
  const [picked] = useState(() => new Set<string>());
  return {
    add: (uri: string | null | undefined) => {
      if (uri) picked.add(uri);
    },
    /** Deletes every photo picked here except the one that was saved. */
    release: (kept: string | null = null) => {
      for (const uri of picked) if (uri !== kept) deleteStoredImage(uri);
      picked.clear();
    },
  };
}
