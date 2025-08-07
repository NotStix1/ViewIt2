import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { profileStore } from '../../lib/profileStore';

export function useProfileId(): string | null {
  const navigate = useNavigate();
  const [profileId, setProfileId] = React.useState<string | null>(profileStore.getSelectedId());

  React.useEffect(() => {
    const unsub = profileStore.subscribe(() => setProfileId(profileStore.getSelectedId()));
    return () => {
      // Ensure proper destructor type (void) and not boolean
      if (typeof unsub === 'function') {
        unsub();
      }
    };
  }, []);

  React.useEffect(() => {
    if (!profileId) {
      // redirect to profiles selection if not set
      navigate('/profiles', { replace: true });
    }
  }, [profileId, navigate]);

  return profileId;
}