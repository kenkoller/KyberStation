'use client';

// Column B of Saber Profiles: everything about the chosen saber.

import { SaberProfileManager } from '../SaberProfileManager';

export function MySaberColumnB(): JSX.Element {
  return (
    <div className="h-full overflow-y-auto p-3" data-testid="my-saber-column-b">
      <SaberProfileManager hasList />
    </div>
  );
}
